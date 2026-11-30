import { addPomDays, type PomDay } from "./day";
import { getPomStatus, pomLengthMinutes } from "./session";
import { sleepMinutes } from "./sleep";
import { weekStart } from "./summary";
import { activeFocos, type Foco } from "./focos";
import type { PomSession, Sector, SleepSession } from "./types";

/**
 * Gamificación: todo se calcula a partir del historial (no hay tablas nuevas),
 * así nunca se desincroniza. Diseño "sin castigo": los interrumpidos no restan
 * XP y la racha tiene comodines para que un día libre no la corte.
 */

/** XP de un PoM de 40 minutos; los más cortos suman en proporción (PER-159). */
export const XP_PER_POM = 10;
const REFERENCE_MINUTES = 40;

/** XP de un bloque según su duración: 40 min → 10, 30 → 8, 20 → 5, 15 → 4. */
export function xpForMinutes(minutes: number): number {
  return Math.round((minutes * XP_PER_POM) / REFERENCE_MINUTES);
}
/** Bonus por cada anillo de foco cerrado en un día. */
export const XP_PER_RING = 20;
/** Días sin PoM por semana (lunes a domingo) que no cortan la racha. */
export const FREEZES_PER_WEEK = 2;

type PomLite = Pick<PomSession, "sector" | "pom_day" | "started_at" | "ends_at" | "discarded_at" | "interrupted_at" | "rating">;
type SleepLite = Pick<SleepSession, "pom_day" | "started_at" | "ended_at">;

/** Anillo del día de un foco: minutos dedicados contra su meta diaria. */
export interface Ring {
  sector: Sector;
  done: number;
  goal: number;
}

export interface Level {
  level: number;
  xp: number;
  /** XP con la que empezó el nivel actual y la que hace falta para el siguiente. */
  from: number;
  to: number;
}

export interface Streak {
  /** Días con al menos un PoM completado en la racha actual. */
  days: number;
  /** Comodines que quedan esta semana. */
  freezesLeft: number;
  /** Si hoy ya hay un PoM (si no, la racha sigue viva pero falta el de hoy). */
  today: boolean;
  best: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  value: number;
  goal: number;
}

export interface GameStats {
  rings: Ring[];
  level: Level;
  streak: Streak;
  achievements: Achievement[];
  totalPoms: number;
}

/** Metas diarias (minutos) de los focos activos que tienen una. */
export function focoGoals(focos: Foco[]): { sector: Sector; goal: number }[] {
  return activeFocos(focos)
    .filter((f) => f.daily_goal_minutes)
    .map((f) => ({ sector: f.id, goal: f.daily_goal_minutes! }));
}

/** XP acumulada necesaria para llegar al nivel `n` (nivel 1 = 0 XP; cada nivel pide 50 XP más que el anterior). */
export function xpForLevel(n: number): number {
  // Nivel 2: 100, nivel 3: 250, nivel 4: 450…
  return n <= 1 ? 0 : 25 * (n - 1) * (n + 2);
}

export function levelFromXp(xp: number): Level {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return { level, xp, from: xpForLevel(level), to: xpForLevel(level + 1) };
}

export function computeGame(input: {
  poms: PomLite[];
  sleeps: SleepLite[];
  focos: Foco[];
  today: PomDay;
  now: Date;
}): GameStats {
  const { poms, sleeps, focos, today, now } = input;
  const goals = focoGoals(focos);

  // Minutos completados por día y foco.
  const byDay = new Map<PomDay, Record<Sector, number>>();
  const ordered = [...poms].sort((a, b) => a.started_at.localeCompare(b.started_at));
  let total = 0;
  let pomXp = 0;
  let fiveStars = 0;
  let cleanRun = 0;
  let bestCleanRun = 0;
  for (const p of ordered) {
    const status = getPomStatus(p, now);
    if (status === "completed") {
      total++;
      const d = byDay.get(p.pom_day) ?? {};
      const minutes = pomLengthMinutes(p);
      pomXp += xpForMinutes(minutes);
      d[p.sector] = (d[p.sector] ?? 0) + minutes;
      byDay.set(p.pom_day, d);
      if (p.rating === 5) fiveStars++;
      cleanRun++;
      bestCleanRun = Math.max(bestCleanRun, cleanRun);
    } else if (status === "interrupted") {
      cleanRun = 0;
    }
  }

  // Anillos de hoy.
  const todayMinutes = byDay.get(today) ?? {};
  const rings = goals.map(({ sector, goal }) => ({ sector, done: todayMinutes[sector] ?? 0, goal }));

  // Anillos cerrados en la historia (XP y logros).
  let ringsClosed = 0;
  let fullDays = 0;
  for (const minutes of byDay.values()) {
    const closed = goals.filter(({ sector, goal }) => (minutes[sector] ?? 0) >= goal).length;
    ringsClosed += closed;
    if (goals.length && closed === goals.length) fullDays++;
  }

  const level = levelFromXp(pomXp + ringsClosed * XP_PER_RING);
  const streak = computeStreak(new Set(byDay.keys()), today);

  // Noches de al menos 7 h (por día PoM).
  const sleepByDay = new Map<PomDay, number>();
  for (const s of sleeps) {
    if (!s.ended_at) continue;
    sleepByDay.set(s.pom_day, (sleepByDay.get(s.pom_day) ?? 0) + sleepMinutes(s, now));
  }
  const goodNights = [...sleepByDay.values()].filter((m) => m >= 7 * 60).length;

  const a = (id: string, title: string, description: string, value: number, goal: number): Achievement => ({
    id,
    title,
    description,
    value: Math.min(value, goal),
    goal,
    unlocked: value >= goal,
  });

  const achievements = [
    a("primer-pom", "Primer bloque", "Completá tu primer PoM.", total, 1),
    a("pom-10", "En marcha", "Completá 10 PoM.", total, 10),
    a("pom-50", "Constancia", "Completá 50 PoM.", total, 50),
    a("pom-100", "Centenario", "Completá 100 PoM.", total, 100),
    a("anillo", "Anillo cerrado", "Llegá a la meta diaria de un foco.", ringsClosed, 1),
    a("dia-redondo", "Día redondo", "Llegá a la meta de todos tus focos el mismo día.", fullDays, 1),
    a("racha-7", "Semana en racha", "Llegá a una racha de 7 días.", streak.best, 7),
    a("racha-30", "Mes en racha", "Llegá a una racha de 30 días.", streak.best, 30),
    a("foco-firme", "Foco firme", "Completá 10 PoM seguidos sin interrumpir ninguno.", bestCleanRun, 10),
    a("cinco-estrellas", "Cinco estrellas", "Valorá 10 PoM con 5 estrellas.", fiveStars, 10),
    a("buen-descanso", "Buen descanso", "Dormí 7 h o más en 5 días.", goodNights, 5),
  ];

  return { rings, level, streak, achievements, totalPoms: total };
}

/**
 * Racha flexible: cuenta los días con al menos un PoM. Un día sin PoM usa un
 * comodín de esa semana (hay 2 por semana); si no quedan, la racha se corta.
 * Hoy nunca la corta: todavía hay tiempo.
 */
export function computeStreak(active: Set<PomDay>, today: PomDay): Streak {
  const days = [...active].filter((d) => d <= today).sort();
  if (!days.length) return { days: 0, freezesLeft: FREEZES_PER_WEEK, today: false, best: 0 };

  const used = new Map<PomDay, number>();
  let streak = 0;
  let best = 0;
  for (let d = days[0]; d <= today; d = addPomDays(d, 1)) {
    if (active.has(d)) {
      streak++;
    } else if (d !== today) {
      const w = weekStart(d);
      const n = used.get(w) ?? 0;
      if (n < FREEZES_PER_WEEK) used.set(w, n + 1);
      else streak = 0;
    }
    best = Math.max(best, streak);
  }
  return {
    days: streak,
    freezesLeft: FREEZES_PER_WEEK - (used.get(weekStart(today)) ?? 0),
    today: active.has(today),
    best,
  };
}
