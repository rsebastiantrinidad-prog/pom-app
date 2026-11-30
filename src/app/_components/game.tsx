import { Check, Flame, Lock, Snowflake, Trophy } from "lucide-react";
import { focoById, formatGoal, type Achievement, type Foco, type Level, type Ring, type Streak } from "@/lib/pom";
import { FOCO_VAR } from "./foco-style";

/**
 * Anillos del día (uno por foco con meta): se cierran al llegar a la meta diaria
 * en minutos. Al lado, la leyenda con los números (no depende del color).
 * Con muchos focos, se dibujan los 4 primeros y la leyenda muestra todos.
 */
export function DayRings({ rings, focos, size = 132 }: { rings: Ring[]; focos: Foco[]; size?: number }) {
  const drawn = rings.slice(0, 4);
  const width = drawn.length > 3 ? 7 : 9;
  const gap = 3;
  const done = rings.reduce((a, r) => a + Math.min(r.done, r.goal), 0);
  const goal = rings.reduce((a, r) => a + r.goal, 0);
  const pct = goal ? Math.round((done / goal) * 100) : 0;
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label={`${pct}% de la meta del día`}>
          {drawn.map((r, i) => {
            const color = FOCO_VAR[focoById(focos, r.sector).color];
            const radius = 50 - width / 2 - i * (width + gap);
            const c = 2 * Math.PI * radius;
            const p = r.goal ? Math.min(1, r.done / r.goal) : 0;
            return (
              <g key={r.sector}>
                <circle cx="50" cy="50" r={radius} fill="none" stroke={color} strokeOpacity="0.16" strokeWidth={width} />
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={color}
                  strokeWidth={width}
                  strokeLinecap="round"
                  strokeDasharray={c}
                  strokeDashoffset={c * (1 - p)}
                  className="transition-[stroke-dashoffset] duration-1000 ease-out"
                  opacity={p === 0 ? 0 : 1}
                />
              </g>
            );
          })}
        </svg>
        <div className="absolute inset-0 grid place-items-center">
          <span className="font-display text-3xl font-bold leading-none tabular-nums">
            {pct}
            <span className="text-base text-muted">%</span>
          </span>
        </div>
      </div>
      <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-2.5">
        {rings.map((r) => {
          const closed = r.done >= r.goal;
          const foco = focoById(focos, r.sector);
          return (
            <li key={r.sector} className="flex items-start gap-2">
              <span aria-hidden className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ background: FOCO_VAR[foco.color] }} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-sm font-semibold leading-tight">{foco.name}</span>
                <span className="text-xs font-semibold text-muted tabular-nums">
                  {formatGoal(r.done)} / {formatGoal(r.goal)}
                </span>
              </span>
              {closed ? (
                <Check className="size-4 text-accent-strong" aria-label="cerrado" />
              ) : (
                <span className="size-4" />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Racha y nivel, en dos fichas compactas. */
export function StreakLevel({ streak, level }: { streak: Streak; level: Level }) {
  const pct = level.to > level.from ? ((level.xp - level.from) / (level.to - level.from)) * 100 : 0;
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="card flex flex-col gap-1 p-4">
        <span className="flex items-center gap-1.5 text-xs font-bold text-muted">
          <Flame className={`size-4 ${streak.days ? "text-[#f08a24]" : ""}`} /> Racha
        </span>
        <span className="font-display text-4xl font-bold leading-none">
          {streak.days} <span className="text-lg text-muted">{streak.days === 1 ? "día" : "días"}</span>
        </span>
        <span className="flex items-center gap-1 text-[11px] font-semibold text-muted">
          <Snowflake className="size-3" /> {streak.freezesLeft} {streak.freezesLeft === 1 ? "comodín" : "comodines"} esta semana
        </span>
      </div>
      <div className="card flex flex-col gap-1 p-4">
        <span className="flex items-center gap-1.5 text-xs font-bold text-muted">
          <Trophy className="size-4 text-primary" /> Nivel
        </span>
        <span className="font-display text-4xl font-bold leading-none">{level.level}</span>
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2" role="img" aria-label={`${level.xp} de ${level.to} XP`}>
          <div className="h-full rounded-full bg-gradient-to-r from-[var(--dbp-teal)] to-[var(--dbp-violet)]" style={{ width: `${pct}%` }} />
        </div>
        <span className="text-[11px] font-semibold text-muted tabular-nums">
          {level.xp - level.from} / {level.to - level.from} XP
        </span>
      </div>
    </div>
  );
}

/** Grilla de logros: los desbloqueados en color, los otros con su progreso. */
export function Achievements({ items }: { items: Achievement[] }) {
  const unlocked = items.filter((a) => a.unlocked).length;
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between">
        <h2 className="font-display text-3xl font-bold leading-none">Logros</h2>
        <span className="text-sm font-bold text-muted tabular-nums">
          {unlocked}/{items.length}
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-3">
        {items.map((a) => (
          <li
            key={a.id}
            className={`card flex flex-col gap-2 p-3.5 ${a.unlocked ? "" : "opacity-75"}`}
          >
            <span
              className={`grid size-10 place-items-center rounded-full ${
                a.unlocked
                  ? "bg-gradient-to-br from-[var(--dbp-teal)] to-[var(--dbp-violet)] text-white"
                  : "bg-surface-2 text-muted"
              }`}
            >
              {a.unlocked ? <Trophy className="size-5" /> : <Lock className="size-4" />}
            </span>
            <span className="font-bold leading-tight">{a.title}</span>
            <span className="text-xs leading-snug text-muted">{a.description}</span>
            {!a.unlocked && a.goal > 1 && (
              <div className="mt-auto flex items-center gap-2">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(a.value / a.goal) * 100}%` }} />
                </div>
                <span className="text-[11px] font-bold text-muted tabular-nums">
                  {a.value}/{a.goal}
                </span>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
