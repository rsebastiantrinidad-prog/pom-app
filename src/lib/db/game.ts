import "server-only";
import { computeGame, getPomDay, type AppSettings, type GameStats, type PomSession, type SleepSession } from "@/lib/pom";
import { listFocos } from "./focos";
import { getDb } from "./index";
import { requireUserId } from "./users";

/** Gamificación calculada sobre todo el historial (son pocas filas por día). */
export async function getGameStats(settings: AppSettings, now: Date): Promise<GameStats> {
  const [db, uid] = await Promise.all([getDb(), requireUserId()]);
  const focosP = listFocos();
  const [poms, sleeps] = await db.batch([
    db
      .prepare(
        `SELECT sector, pom_day, started_at, ends_at, discarded_at, interrupted_at, rating
         FROM pom_sessions WHERE user_id = ? AND discarded_at IS NULL`,
      )
      .bind(uid),
    db.prepare("SELECT pom_day, started_at, ended_at FROM sleep_sessions WHERE user_id = ? AND ended_at IS NOT NULL").bind(uid),
  ]);
  return computeGame({
    poms: poms.results as Pick<PomSession, "sector" | "pom_day" | "started_at" | "ends_at" | "discarded_at" | "interrupted_at" | "rating">[],
    sleeps: sleeps.results as Pick<SleepSession, "pom_day" | "started_at" | "ended_at">[],
    focos: await focosP,
    today: getPomDay(now, settings.day_start_hour),
    now,
  });
}
