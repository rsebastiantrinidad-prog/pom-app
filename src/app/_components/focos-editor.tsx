"use client";

import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, Check, Plus } from "lucide-react";
import { saveFocosAction } from "@/app/actions";
import { FOCO_COLOR_LABELS, FOCO_COLORS, formatGoal, MAX_ACTIVE_FOCOS, type Foco, type FocoColor } from "@/lib/pom";
import { FOCO_TEX } from "./foco-style";

type Row = { id: string; name: string; color: FocoColor; daily_goal_minutes: number | null; archived: boolean; isNew: boolean };

/** Opciones de meta diaria (minutos). */
const GOALS = [30, 60, 90, 120, 180, 240, 300, 360, 480];

/**
 * Focos (PER-155): crear, renombrar, elegir color, meta diaria, ordenar y
 * archivar. Nada se borra: archivar lo saca de la pantalla Foco pero su
 * historial sigue en Avance.
 */
export function FocosEditor({ initial }: { initial: Foco[] }) {
  const [rows, setRows] = useState<Row[]>(() =>
    initial.map((f) => ({
      id: f.id,
      name: f.name,
      color: f.color,
      daily_goal_minutes: f.daily_goal_minutes,
      archived: !!f.archived_at,
      isNew: false,
    })),
  );
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const active = rows.filter((r) => !r.archived);
  const archived = rows.filter((r) => r.archived);
  const update = (id: string, patch: Partial<Row>) => {
    setMsg(null);
    setRows((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };
  const move = (id: string, delta: number) => {
    setMsg(null);
    setRows((all) => {
      const list = all.filter((r) => !r.archived);
      const i = list.findIndex((r) => r.id === id);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= list.length) return all;
      [list[i], list[j]] = [list[j], list[i]];
      return [...list, ...all.filter((r) => r.archived)];
    });
  };
  const add = () => {
    setMsg(null);
    const used = new Set(rows.filter((r) => !r.archived).map((r) => r.color));
    const color = FOCO_COLORS.find((c) => !used.has(c)) ?? "gris";
    const id = `f-${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
    setRows((all) => [
      ...all.filter((r) => !r.archived),
      { id, name: "", color, daily_goal_minutes: null, archived: false, isNew: true },
      ...all.filter((r) => r.archived),
    ]);
  };

  const card = (r: Row, i: number) => (
    <li key={r.id} className={`card flex flex-col gap-3 p-4 ${r.archived ? "opacity-70" : ""}`}>
      <div className="flex items-center gap-2">
        <span aria-hidden className={`size-5 shrink-0 rounded-md ${FOCO_TEX[r.color]}`} />
        <input
          aria-label="Nombre del foco"
          value={r.name}
          onChange={(e) => update(r.id, { name: e.target.value })}
          maxLength={40}
          placeholder="Ej.: Driven By People"
          className="min-w-0 flex-1 rounded-xl border border-transparent bg-transparent px-2 py-1.5 text-lg font-bold placeholder:font-semibold placeholder:text-muted focus:border-primary focus:outline-none"
        />
        {!r.archived && (
          <div className="flex">
            <button type="button" onClick={() => move(r.id, -1)} disabled={i === 0} aria-label="Subir" className="press grid size-9 place-items-center rounded-full text-muted disabled:opacity-25">
              <ArrowUp className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => move(r.id, 1)}
              disabled={i === active.length - 1}
              aria-label="Bajar"
              className="press grid size-9 place-items-center rounded-full text-muted disabled:opacity-25"
            >
              <ArrowDown className="size-4" />
            </button>
          </div>
        )}
      </div>

      {!r.archived && (
        <>
          <div role="radiogroup" aria-label="Color" className="flex flex-wrap gap-2">
            {FOCO_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                role="radio"
                aria-checked={r.color === c}
                aria-label={FOCO_COLOR_LABELS[c]}
                title={FOCO_COLOR_LABELS[c]}
                onClick={() => update(r.id, { color: c })}
                className={`press grid size-9 place-items-center rounded-full ${FOCO_TEX[c]} ${
                  r.color === c ? "ring-2 ring-foreground ring-offset-2 ring-offset-[var(--surface)]" : ""
                }`}
              >
                {r.color === c && <Check className="size-4 text-white mix-blend-difference" />}
              </button>
            ))}
          </div>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="font-semibold">Meta diaria</span>
            <select
              value={r.daily_goal_minutes ?? ""}
              onChange={(e) => update(r.id, { daily_goal_minutes: e.target.value ? Number(e.target.value) : null })}
              className="rounded-xl border border-line bg-surface-2 px-3 py-2 text-base"
            >
              <option value="">Sin meta</option>
              {[...new Set([...GOALS, ...(r.daily_goal_minutes ? [r.daily_goal_minutes] : [])])]
                .sort((a, b) => a - b)
                .map((m) => (
                  <option key={m} value={m}>
                    {formatGoal(m)}
                  </option>
                ))}
            </select>
          </label>
        </>
      )}

      {r.isNew ? (
        <button type="button" onClick={() => setRows((all) => all.filter((x) => x.id !== r.id))} className="press self-start text-sm font-bold text-muted">
          Quitar
        </button>
      ) : (
        <button
          type="button"
          onClick={() => update(r.id, { archived: !r.archived })}
          className="press flex items-center gap-1.5 self-start text-sm font-bold text-muted hover:text-primary"
        >
          {r.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
          {r.archived ? "Volver a usar" : "Archivar"}
        </button>
      )}
    </li>
  );

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setMsg(null);
        startTransition(async () => {
          const res = await saveFocosAction(
            [...active, ...archived].map(({ id, name, color, daily_goal_minutes, archived }) => ({
              id,
              name,
              color,
              daily_goal_minutes,
              archived,
            })),
          );
          if (res.ok) {
            setMsg({ ok: true, text: "Guardado." });
            setRows((all) => all.map((r) => ({ ...r, isNew: false })));
          } else setMsg({ ok: false, text: res.error });
        });
      }}
    >
      <ul className="flex flex-col gap-3">{active.map(card)}</ul>

      {active.length < MAX_ACTIVE_FOCOS ? (
        <button
          type="button"
          onClick={add}
          className="press flex items-center justify-center gap-2 rounded-xl border border-dashed border-primary py-3 font-bold text-primary"
        >
          <Plus className="size-4" /> Agregar foco
        </button>
      ) : (
        <p className="text-center text-xs text-muted">Podés tener hasta {MAX_ACTIVE_FOCOS} focos activos.</p>
      )}

      {archived.length > 0 && (
        <details className="flex flex-col gap-3">
          <summary className="cursor-pointer px-1 text-sm font-bold text-muted">Archivados ({archived.length})</summary>
          <ul className="mt-3 flex flex-col gap-3">{archived.map(card)}</ul>
        </details>
      )}

      {msg && <p className={`text-sm font-bold ${msg.ok ? "text-accent-strong" : "text-red-600"}`}>{msg.text}</p>}

      <button
        type="submit"
        disabled={pending}
        className="press sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] rounded-2xl bg-primary py-4 font-display text-3xl font-bold text-primary-fg shadow-lg shadow-primary/25 disabled:opacity-50"
      >
        {pending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}
