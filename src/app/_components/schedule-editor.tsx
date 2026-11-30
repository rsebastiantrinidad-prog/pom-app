"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { saveScheduleAction } from "@/app/actions";
import type { Foco, ScheduleSlot, Sector } from "@/lib/pom";

const input =
  "rounded-xl border border-line bg-background px-2 py-1.5 text-base focus:border-primary focus:outline-none";

/**
 * Horario opcional (PER-89, PER-156): cada fila sugiere un foco según la hora,
 * con PoM planificados y sugerencias por bloque (PER-93). Sin filas, la app
 * propone el último foco usado.
 */
export function ScheduleEditor({
  initial,
  initialShowHints,
  focos,
}: {
  initial: ScheduleSlot[];
  initialShowHints: boolean;
  focos: Foco[];
}) {
  const [slots, setSlots] = useState<ScheduleSlot[]>(initial);
  const [showHints, setShowHints] = useState(initialShowHints);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const update = (i: number, patch: Partial<ScheduleSlot>) => {
    setMsg(null);
    setSlots((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const res = await saveScheduleAction(slots, showHints);
          setMsg(res.ok ? { ok: true, text: "Guardado." } : { ok: false, text: res.error });
        });
      }}
    >
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-3xl font-bold leading-none">Horario (opcional)</h2>
        <p className="text-sm text-muted">
          Si cargás tus horarios, la app te sugiere el foco según la hora. Si no, te propone el último que usaste.
        </p>
      </div>
      {slots.length === 0 && <p className="card px-4 py-4 text-sm text-muted">No tenés horarios cargados.</p>}

      {slots.map((s, i) => (
        <fieldset
          key={i}
          style={{ "--i": i } as React.CSSProperties}
          className="stagger rounded-2xl flex animate-fade-up flex-col gap-3 border border-line bg-surface p-4 shadow-[var(--shadow)]"
        >
          <div className="flex items-center gap-2">
            <input
              aria-label="Nombre del horario"
              value={s.label}
              onChange={(e) => update(i, { label: e.target.value })}
              maxLength={60}
              className={`${input} min-w-0 flex-1 font-bold`}
            />
            <button
              type="button"
              onClick={() => setSlots((all) => all.filter((_, j) => j !== i))}
              className="press grid size-9 place-items-center rounded-full text-muted hover:text-red-600"
              aria-label="Quitar horario"
            >
              <Trash2 className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-sm">
              Desde
              <input type="time" value={s.start} onChange={(e) => update(i, { start: e.target.value })} className={input} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Hasta
              {/* El reloj del celular no tiene "24:00": se elige 00:00 y se guarda como medianoche (fin del día). */}
              <input
                type="time"
                value={s.end === "24:00" ? "00:00" : s.end}
                onChange={(e) => update(i, { end: e.target.value === "00:00" ? "24:00" : e.target.value })}
                className={input}
              />
              {s.end === "24:00" && <span className="text-xs text-muted">Medianoche (fin del día)</span>}
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1 text-sm">
              Sugerir foco
              <select
                value={s.sector ?? ""}
                onChange={(e) => update(i, { sector: (e.target.value || null) as Sector | null })}
                className={input}
              >
                <option value="">Ninguno</option>
                {focos
                  .filter((f) => !f.archived_at || f.id === s.sector)
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                      {f.archived_at ? " (archivado)" : ""}
                    </option>
                  ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              PoM planificados
              <input
                type="number"
                min={1}
                max={20}
                value={s.pom_count ?? ""}
                onChange={(e) => update(i, { pom_count: e.target.value ? Number(e.target.value) : null })}
                className={input}
              />
            </label>
          </div>

          {s.sector && s.pom_count ? (
            <details className="text-sm" open={Boolean(s.focus_hints && Object.keys(s.focus_hints).length)}>
              <summary className="cursor-pointer font-bold text-accent-strong">Sugerencia por bloque</summary>
              <div className="mt-2 flex flex-col gap-1.5">
                {Array.from({ length: s.pom_count }, (_, k) => String(k + 1)).map((n) => (
                  <label key={n} className="flex items-center gap-2">
                    <span className="w-16 shrink-0 text-muted">Bloque {n}</span>
                    <input
                      value={s.focus_hints?.[n] ?? ""}
                      onChange={(e) => update(i, { focus_hints: { ...s.focus_hints, [n]: e.target.value } })}
                      maxLength={80}
                      placeholder="(sin pista)"
                      className={`${input} min-w-0 flex-1`}
                    />
                  </label>
                ))}
              </div>
            </details>
          ) : null}
        </fieldset>
      ))}

      <button
        type="button"
        onClick={() =>
          setSlots((all) => [...all, { start: "00:00", end: "01:00", label: "Nuevo horario", sector: null, pom_count: null }])
        }
        className="press rounded-xl flex items-center justify-center gap-2 border border-dashed border-primary py-3 font-bold text-primary"
      >
        <Plus className="size-4" /> Agregar horario
      </button>

      <label className="rounded-2xl flex items-center justify-between gap-3 border border-line bg-surface p-4 shadow-[var(--shadow)]">
        <span>
          <span className="block font-bold">Mostrar sugerencia por bloque</span>
          <span className="text-sm text-muted">La pista aparece al iniciar y durante el bloque.</span>
        </span>
        <input
          type="checkbox"
          checked={showHints}
          onChange={(e) => {
            setMsg(null);
            setShowHints(e.target.checked);
          }}
          className="size-6 accent-[var(--primary)]"
        />
      </label>

      {msg && <p className={`text-sm font-bold ${msg.ok ? "text-accent-strong" : "text-red-600"}`}>{msg.text}</p>}

      <button
        type="submit"
        disabled={pending}
        className="press rounded-2xl sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] bg-primary py-4 font-display text-3xl font-bold text-primary-fg shadow-lg shadow-primary/25 disabled:opacity-50"
      >
        {pending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
