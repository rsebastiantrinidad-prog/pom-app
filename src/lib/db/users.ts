import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { verifyAccessJwt } from "@/lib/auth/access";
import { DEFAULT_SETTINGS } from "@/lib/pom";

/**
 * Personas que usan PoM (PER-81, PER-165). La identidad la da Cloudflare Access
 * (login con Google); la app decide quién está invitado.
 */

export interface User {
  id: string;
  email: string | null;
  role: "admin" | "member";
  created_at: string;
  first_seen_at: string | null;
  last_seen_at: string | null;
  disabled_at: string | null;
}

export type Session =
  | { status: "ok"; user: User & { email: string } }
  | { status: "no-access"; email: string | null };

async function env() {
  return (await getCloudflareContext({ async: true })).env;
}

/** Mail de quien hace el pedido, verificado con el token de Access. */
async function identityEmail(): Promise<string | null> {
  const e = await env();
  // Solo en desarrollo local (.dev.vars): no hay Access delante.
  if (e.DEV_USER_EMAIL) return e.DEV_USER_EMAIL.trim().toLowerCase();
  const token = (await headers()).get("cf-access-jwt-assertion");
  if (!token || !e.ACCESS_TEAM_DOMAIN || !e.ACCESS_AUD) return null;
  return verifyAccessJwt(token, { teamDomain: e.ACCESS_TEAM_DOMAIN, aud: e.ACCESS_AUD });
}

/** Focos con los que arranca una persona nueva (los puede cambiar en Más → Focos). */
const STARTER_FOCOS = [
  { name: "Trabajo", color: "violeta", goal: 240 },
  { name: "Estudio", color: "noche", goal: 60 },
  { name: "Personal", color: "turquesa", goal: null },
] as const;

/** Prepara focos y ajustes la primera vez que entra alguien invitado. */
async function setupNewUser(db: D1Database, userId: string, now: string) {
  const has = await db.prepare("SELECT 1 FROM user_settings WHERE user_id = ?").bind(userId).first();
  if (has) return;
  const rand = () => `f-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  await db.batch([
    db
      .prepare("INSERT INTO user_settings (user_id, phone_apps) VALUES (?, json(?))")
      .bind(userId, JSON.stringify(DEFAULT_SETTINGS.phone_apps)),
    ...STARTER_FOCOS.map((f, i) =>
      db
        .prepare("INSERT INTO focos (id, user_id, name, color, sort, daily_goal_minutes) VALUES (?, ?, ?, ?, ?, ?)")
        .bind(rand(), userId, f.name, f.color, i, f.goal),
    ),
    db.prepare("UPDATE users SET first_seen_at = coalesce(first_seen_at, ?) WHERE id = ?").bind(now, userId),
  ]);
}

/**
 * Sesión del pedido actual (una sola vez por pedido). La primera identidad que
 * llega cuando el dueño todavía no tiene mail lo reclama: en ese momento
 * Access sigue limitado al dueño, así que nadie más puede llegar.
 */
export const getSession = cache(async (): Promise<Session> => {
  const email = await identityEmail();
  if (!email) return { status: "no-access", email: null };
  const db = (await env()).DB;
  const now = new Date().toISOString();

  let user = await db.prepare("SELECT * FROM users WHERE email = ?").bind(email).first<User>();
  if (!user) {
    const claimed = await db
      .prepare("UPDATE users SET email = ?, first_seen_at = coalesce(first_seen_at, ?) WHERE id = 'owner' AND email IS NULL")
      .bind(email, now)
      .run();
    if (claimed.meta.changes) user = await db.prepare("SELECT * FROM users WHERE id = 'owner'").first<User>();
  }
  if (!user || user.disabled_at) return { status: "no-access", email };

  await setupNewUser(db, user.id, now);
  // Última vez que entró (como mucho una escritura cada 10 minutos).
  if (!user.last_seen_at || Date.parse(now) - Date.parse(user.last_seen_at) > 10 * 60_000) {
    await db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").bind(now, user.id).run();
  }
  return { status: "ok", user: { ...user, email } };
});

/** Id del usuario actual; corta el pedido si no tiene acceso. */
export async function requireUserId(): Promise<string> {
  const s = await getSession();
  if (s.status !== "ok") throw new Error("Sin acceso");
  return s.user.id;
}

export async function requireAdmin(): Promise<User> {
  const s = await getSession();
  if (s.status !== "ok" || s.user.role !== "admin") throw new Error("Solo el administrador");
  return s.user;
}

// ---------------------------------------------------------------------------
// Invitaciones (solo administrador)
// ---------------------------------------------------------------------------

export async function listUsers(): Promise<User[]> {
  await requireAdmin();
  const db = (await env()).DB;
  const { results } = await db.prepare("SELECT * FROM users ORDER BY role, coalesce(email, '')").all<User>();
  return results;
}

/** Invita (o vuelve a habilitar) un mail. */
export async function inviteUser(email: string): Promise<void> {
  const admin = await requireAdmin();
  const db = (await env()).DB;
  await db
    .prepare(
      `INSERT INTO users (email, role, invited_by) VALUES (?, 'member', ?)
       ON CONFLICT (email) DO UPDATE SET disabled_at = NULL`,
    )
    .bind(email, admin.id)
    .run();
}

/** Da de baja o vuelve a habilitar (nunca al administrador). */
export async function setUserDisabled(id: string, disabled: boolean): Promise<boolean> {
  await requireAdmin();
  const db = (await env()).DB;
  const { meta } = await db
    .prepare("UPDATE users SET disabled_at = ? WHERE id = ? AND role <> 'admin'")
    .bind(disabled ? new Date().toISOString() : null, id)
    .run();
  return meta.changes > 0;
}
