"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { startPomAction } from "@/app/actions";
import {
  formatGoal,
  getSlotProgress,
  POM_DURATIONS,
  type Foco,
  type PomDuration,
  type PomSession,
  type ScheduleSlot,
  type Sector,
} from "@/lib/pom";
import { unlockAudio } from "./alarm";
import { FOCO_VAR } from "./foco-style";
import { StartCountdown } from "./start-countdown";

type PomLite = Pick<PomSession, "sector" | "started_at" | "ends_at" | "discarded_at" | "interrupted_at">;

const R = 45;
const C = 2 * Math.PI * R;

/**
 * Pantalla Foco en reposo: un anillo grande con el avance del día del foco
 * elegido, tus focos en chips y un solo botón. El objetivo es obligatorio
 * (PER-83). El foco se preselecciona con la sugerencia del horario (si hay) o
 * con el último usado (PER-156), y siempre se puede cambiar.
 */
export function StartForm({
  focos,
  lastFocoId,
  todayMinutes,
  schedule,
  todaysPoms,
  showHints,
  serverNow,
  defaultMinutes,
}: {
  /** Focos activos, en orden. */
  focos: Foco[];
  lastFocoId: Sector | null;
  /** Minutos completados hoy por foco. */
  todayMinutes: Record<Sector, number>;
  schedule: ScheduleSlot[];
  todaysPoms: PomLite[];
  showHints: boolean;
  serverNow: number;
  /** Duración preseleccionada: la del último PoM (PER-158). */
  defaultMinutes: PomDuration;
}) {
  const [pomMinutes, setPomMinutes] = useState<PomDuration>(defaultMinutes);
  const [now, setNow] = useState(serverNow);
  const progress = getSlotProgress(schedule, todaysPoms, new Date(now), showHints);
  const isActive = (id: Sector | null | undefined): id is Sector => !!id && focos.some((f) => f.id === id);
  const suggested = isActive(progress?.slot.sector) ? progress!.slot.sector : null;
  const fallback = isActive(lastFocoId) ? lastFocoId : (focos[0]?.id ?? null);

  const [objective, setObjective] = useState("");
  // null = seguir la sugerencia; un valor = el usuario eligió a mano.
  const [picked, setPicked] = useState<Sector | null>(null);
  const sector = (isActive(picked) ? picked : null) ?? suggested ?? fallback;
  const foco = focos.find((f) => f.id === sector) ?? null;
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const ready = objective.trim().length > 0 && sector !== null && !pending;

  // Cuenta regresiva de 5 s antes de arrancar: el PoM se crea recién al llegar a cero.
  const [counting, setCounting] = useState<{ objective: string; sector: Sector; minutes: PomDuration } | null>(null);
  const startNow = useCallback(() => {
    if (!counting) return;
    const { objective: text, sector: s, minutes } = counting;
    startTransition(async () => {
      const res = await startPomAction(text, s, minutes);
      if (res.ok) {
        setObjective("");
        setPicked(null);
      } else {
        setCounting(null);
        setError(res.error);
      }
    });
  }, [counting]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const goal = foco?.daily_goal_minutes ?? 0;
  const done = sector ? (todayMinutes[sector] ?? 0) : 0;
  const ratio = goal ? Math.min(1, done / goal) : 0;
  const ringColor = foco ? FOCO_VAR[foco.color] : "var(--line)";
  const inSlot = progress && progress.slot.sector === sector;

  return (
    <form
      className="flex flex-1 flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || !sector) return;
        unlockAudio(); // el toque habilita el sonido de la cuenta y de la alarma
        setError(null);
        setCounting({ objective: objective.trim(), sector, minutes: pomMinutes });
      }}
    >
      {counting && (
        <StartCountdown
          foco={focos.find((f) => f.id === counting.sector) ?? null}
          objective={counting.objective}
          minutes={counting.minutes}
          onCancel={() => setCounting(null)}
          onDone={startNow}
        />
      )}
      {/* Ahora */}
      <div className="flex animate-fade-up flex-col items-center gap-1 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">{suggested ? "Ahora te toca" : "Foco"}</p>
        <p className="font-display text-3xl font-bold leading-none">{foco?.name ?? "Creá tu primer foco"}</p>
        {inSlot && progress.total ? (
          <p className="text-sm font-semibold text-muted">
            Bloque {progress.blockNumber} de {progress.total}
            {progress.blockNumber > progress.total ? " · extra" : ""}
          </p>
        ) : null}
      </div>

      {/* Anillo: avance del día del foco elegido contra su meta */}
      <div className="relative mx-auto aspect-square w-[min(64vw,15rem)] animate-fade-up [animation-delay:80ms]">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke={ringColor} strokeOpacity={foco ? 0.18 : 1} strokeWidth="5" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={ringColor}
            strokeWidth="5"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - ratio)}
            opacity={ratio ? 1 : 0}
            className="transition-[stroke-dashoffset,stroke] duration-700"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-7xl font-bold leading-none tabular-nums tracking-tight">
            {String(pomMinutes).padStart(2, "0")}:00
          </span>
          <span className="mt-1 px-6 text-center text-xs font-semibold text-muted">
            {goal ? `${formatGoal(done)} de ${formatGoal(goal)} hoy` : "minutos de foco"}
          </span>
        </div>
      </div>

      {inSlot && progress.hint && (
        <p className="-mt-2 flex items-center justify-center gap-1.5 text-sm font-semibold text-accent-strong">
          <Sparkles className="size-4" /> {progress.hint}
        </p>
      )}

      <div className="mt-auto flex animate-fade-up flex-col gap-3 [animation-delay:160ms]">
        {/* Focos: chips con su color */}
        {focos.length ? (
          <div role="radiogroup" aria-label="Foco" className="flex flex-wrap justify-center gap-2">
            {focos.map((f) => {
              const on = sector === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setPicked(f.id)}
                  className={`press relative flex max-w-full items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold ${
                    on ? "border-transparent bg-foreground text-background" : "border-line bg-surface text-foreground"
                  }`}
                >
                  <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: FOCO_VAR[f.color] }} />
                  <span className="truncate">{f.name}</span>
                  {f.id === suggested && !on && (
                    <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-primary" aria-label="sugerido" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <Link href="/focos" className="text-center text-sm font-bold text-primary">
            Creá tu primer foco para empezar
          </Link>
        )}

        {/* Duración del bloque (PER-158) */}
        <div role="radiogroup" aria-label="Duración" className="grid grid-cols-4 gap-1 rounded-2xl bg-surface-2 p-1">
          {POM_DURATIONS.map((m) => {
            const on = pomMinutes === m;
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPomMinutes(m)}
                className={`press rounded-xl py-2 text-sm font-bold tabular-nums ${
                  on ? "bg-surface text-foreground shadow-sm" : "text-muted"
                }`}
              >
                {m} min
              </button>
            );
          })}
        </div>

        <label className="sr-only" htmlFor="objective">
          Objetivo del bloque
        </label>
        <input
          id="objective"
          value={objective}
          onChange={(e) => setObjective(e.target.value)}
          maxLength={500}
          autoComplete="off"
          enterKeyHint="go"
          placeholder={`¿Qué vas a lograr en ${pomMinutes} minutos?`}
          className="w-full rounded-2xl border border-line bg-surface px-4 py-3.5 text-base shadow-[var(--shadow)] transition-colors placeholder:text-muted focus:border-primary focus:outline-none"
        />

        {error && <p className="text-sm font-semibold text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={!ready}
          className="press group flex items-center justify-center gap-2 rounded-2xl bg-primary py-4 font-display text-3xl font-bold text-primary-fg shadow-lg shadow-primary/25 disabled:bg-surface-2 disabled:text-muted disabled:shadow-none"
        >
          {pending ? "Iniciando…" : "Empezar"}
          <ArrowRight className="size-6 transition-transform duration-300 group-enabled:group-hover:translate-x-1" />
        </button>
      </div>
    </form>
  );
}
