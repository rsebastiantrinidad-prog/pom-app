import "server-only";
import type { Foco, FocoInput } from "@/lib/pom";
import { getDb } from "./index";
import { requireUserId } from "./users";

/** Acceso a `focos` (PER-154, PER-155). Nunca se borran: se archivan. */

export async function listFocos(): Promise<Foco[]> {
  const [db, uid] = await Promise.all([getDb(), requireUserId()]);
  const { results } = await db
    .prepare("SELECT id, name, color, sort, daily_goal_minutes, archived_at FROM focos WHERE user_id = ? ORDER BY sort, name")
    .bind(uid)
    .all<Foco>();
  return results;
}

/** Guarda la lista completa (ya validada): crea los nuevos y actualiza el resto, en un solo lote. */
export async function saveFocos(focos: FocoInput[], now: Date): Promise<void> {
  const [db, uid] = await Promise.all([getDb(), requireUserId()]);
  const iso = now.toISOString();
  await db.batch(
    focos.map((f, i) =>
      f.isNew
        ? db
            .prepare(
              "INSERT INTO focos (id, user_id, name, color, sort, daily_goal_minutes, archived_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
            )
            .bind(f.id, uid, f.name, f.color, i, f.daily_goal_minutes, f.archived ? iso : null)
        : db
            .prepare(
              `UPDATE focos SET name = ?, color = ?, sort = ?, daily_goal_minutes = ?,
                 archived_at = CASE WHEN ? THEN coalesce(archived_at, ?) ELSE NULL END
               WHERE id = ? AND user_id = ?`,
            )
            .bind(f.name, f.color, i, f.daily_goal_minutes, f.archived ? 1 : 0, iso, f.id, uid),
    ),
  );
}

/** Foco y duración del último PoM iniciado (para preseleccionarlos, PER-156 y PER-158). */
export async function getLastPomPrefs(): Promise<{ focoId: string | null; minutes: number | null }> {
  const [db, uid] = await Promise.all([getDb(), requireUserId()]);
  const row = await db
    .prepare(
      `SELECT sector, CAST(round((julianday(ends_at) - julianday(started_at)) * 1440) AS INTEGER) AS minutes
       FROM pom_sessions WHERE user_id = ? AND discarded_at IS NULL ORDER BY started_at DESC LIMIT 1`,
    )
    .bind(uid)
    .first<{ sector: string; minutes: number }>();
  return { focoId: row?.sector ?? null, minutes: row?.minutes ?? null };
}
