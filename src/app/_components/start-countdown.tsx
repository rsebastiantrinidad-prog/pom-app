"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { Foco } from "@/lib/pom";
import { playTick } from "./alarm";
import { Ambient } from "./ambient";
import { FocoTag } from "./foco-style";

export const COUNTDOWN_SECONDS = 5;

/**
 * Cuenta regresiva de 5 segundos antes de que arranque el PoM: un momento para
 * soltar todo y prepararse. El bloque recién se crea al llegar a cero; "Cancelar"
 * vuelve atrás sin guardar nada.
 */
export function StartCountdown({
  foco,
  objective,
  minutes,
  onDone,
  onCancel,
}: {
  foco: Foco | null;
  objective: string;
  minutes: number;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [left, setLeft] = useState(COUNTDOWN_SECONDS);
  const done = useRef(false);

  useEffect(() => {
    playTick();
    const startedAt = Date.now();
    // Se calcula con el reloj (no sumando intervalos) para que sean 5 s exactos.
    const id = setInterval(() => {
      const remaining = COUNTDOWN_SECONDS - Math.floor((Date.now() - startedAt) / 1000);
      setLeft((prev) => {
        if (remaining !== prev && remaining > 0) playTick();
        return Math.max(0, remaining);
      });
    }, 100);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (left > 0 || done.current) return;
    done.current = true;
    playTick(true);
    onDone();
  }, [left, onDone]);

  const R = 46;
  const C = 2 * Math.PI * R;

  return (
    <section
      aria-label="El PoM está por empezar"
      aria-live="assertive"
      data-overlay
      className="fixed inset-0 isolate z-50 flex animate-fade-in flex-col items-center justify-between bg-background px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(3rem,env(safe-area-inset-top))] text-center"
    >
      <Ambient intensity="focus" />

      <div className="flex flex-col items-center gap-2">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted">Tu PoM empieza en</p>
        {foco && <FocoTag foco={foco} className="text-sm font-bold text-muted" />}
      </div>

      <div className="relative aspect-square w-[min(70vw,16rem)]">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--line)" strokeWidth="3" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke="var(--primary)"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - left / COUNTDOWN_SECONDS)}
            className="transition-[stroke-dashoffset] duration-1000 ease-linear"
          />
        </svg>
        <span
          key={left}
          className="absolute inset-0 grid animate-pop place-items-center font-display text-[min(40vw,9rem)] font-bold leading-none tabular-nums"
        >
          {left > 0 ? left : "¡Ya!"}
        </span>
      </div>

      <div className="flex w-full max-w-sm flex-col items-center gap-5">
        <div className="flex flex-col gap-1">
          <p className="text-lg font-bold leading-snug">{objective}</p>
          <p className="text-sm font-semibold text-muted">{minutes} minutos · dejá el celular a un lado</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="press flex items-center gap-2 rounded-full border border-line bg-surface px-6 py-3 font-bold text-muted hover:text-foreground"
        >
          <X className="size-4" /> Cancelar
        </button>
      </div>
    </section>
  );
}
