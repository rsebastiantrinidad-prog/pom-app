import "server-only";
import type { PhoneApp, PhoneUsage, PomDay } from "@/lib/pom";
import { getDb } from "./index";
import { requireUserId } from "./users";

/** Acceso a `phone_usage` (PER-96) y a la lista de apps (PER-97). */

export async function listUsageForDay(day: PomDay): Promise<PhoneUsage[]> {
  const [db, uid] = await Promise.all([getDb(), requireUserId()]);
  const { results } = await db
    .prepare("SELECT * FROM phone_usage WHERE user_id = ? AND pom_day = ? ORDER BY app")
    .bind(uid, day)
    .all<PhoneUsage>();
  return results;
}

/** Un solo valor por día y app: si ya existe, se reemplaza. Todo en una transacción. */
export async function saveUsage(day: PomDay, entries: { app: string; minutes: number }[]): Promise<void> {
  if (!entries.length) return;
  const [db, uid] = await Promise.all([getDb(), requireUserId()]);
  const stmt = db.prepare(
    `INSERT INTO phone_usage (user_id, pom_day, app, minutes) VALUES (?, ?, ?, ?)
     ON CONFLICT (user_id, pom_day, app) DO UPDATE SET minutes = excluded.minutes`,
  );
  await db.batch(entries.map((e) => stmt.bind(uid, day, e.app, e.minutes)));
}

/**
 * Guarda la lista de apps. Al renombrar, también se renombran sus registros
 * históricos para no perder datos. Todo en una transacción.
 */
export async function savePhoneApps(apps: PhoneApp[], renames: { from: string; to: string }[]): Promise<void> {
  const [db, uid] = await Promise.all([getDb(), requireUserId()]);
  // Pasa por un nombre temporal para permitir intercambios (A↔B) sin chocar con UNIQUE(user_id, pom_day, app).
  const tmp = (i: number) => `__pom_rename_${i}__`;
  const rename = "UPDATE phone_usage SET app = ? WHERE user_id = ? AND app = ?";
  await db.batch([
    ...renames.map((r, i) => db.prepare(rename).bind(tmp(i), uid, r.from)),
    ...renames.map((r, i) => db.prepare(rename).bind(r.to, uid, tmp(i))),
    db.prepare("UPDATE user_settings SET phone_apps = json(?) WHERE user_id = ?").bind(JSON.stringify(apps), uid),
  ]);
}
