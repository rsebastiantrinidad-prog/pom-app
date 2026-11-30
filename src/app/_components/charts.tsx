import { focoById, of, type Foco, type PerSector } from "@/lib/pom";
import { FOCO_TEX } from "./foco-style";

/**
 * Gráficos de barras horizontales (PER-100, PER-101, PER-110): en el celular se
 * leen mejor que columnas, y cada fila lleva su número escrito, así nada depende
 * solo del color. Cada foco suma su textura (rayas, puntos, liso…).
 */

export interface PomRow {
  key: string;
  label: string;
  completed: PerSector<number>;
  total: number;
  /** Texto extra a la derecha del desglose (ej. valoración promedio). */
  extra?: string | null;
}

/**
 * Barras apiladas por foco (en el orden de `focos`). Por defecto cuenta PoM; con
 * `format` muestra otra magnitud, por ejemplo minutos dedicados (PER-160).
 */
export function PomBars({
  rows,
  focos,
  format = String,
}: {
  rows: PomRow[];
  focos: Foco[];
  format?: (n: number) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.total));
  return (
    <ol className="flex flex-col gap-3">
      {rows.map((r) => {
        const parts = focos.filter((f) => of(r.completed, f.id) > 0);
        const desc = parts.map((f) => `${format(of(r.completed, f.id))} ${f.name}`).join(" · ");
        return (
          <li key={r.key} className="grid grid-cols-[3.75rem_1fr_auto] items-center gap-x-2 gap-y-1">
            <span className="text-sm font-bold capitalize leading-tight">{r.label}</span>
            <div
              className="flex h-5 gap-[2px] overflow-hidden rounded-r-[4px] bg-tint"
              role="img"
              aria-label={`${r.label}: ${format(r.total)}${desc ? ` (${desc})` : ""}`}
            >
              {parts.map((f) => (
                <span
                  key={f.id}
                  title={`${f.name}: ${format(of(r.completed, f.id))}`}
                  className={`h-full last:rounded-r-[4px] ${FOCO_TEX[f.color]}`}
                  style={{ width: `${(of(r.completed, f.id) / max) * 100}%` }}
                />
              ))}
            </div>
            <span className="min-w-8 text-right font-display text-2xl font-bold leading-none tabular-nums">{format(r.total)}</span>
            {(desc || r.extra) && (
              <span className="col-start-2 col-end-4 -mt-0.5 text-[11px] font-semibold text-muted">
                {desc}
                {desc && r.extra && " · "}
                {r.extra}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

export interface MetricRow {
  key: string;
  label: string;
  /** Minutos, o null si no hay dato. */
  value: number | null;
}

/** Horas por fila con eje en horas. Los días sin dato se ven vacíos (punteados). */
export function HoursBars({
  rows,
  barClass,
  format,
  minScaleHours = 4,
}: {
  rows: MetricRow[];
  barClass: string;
  format: (minutes: number) => string;
  minScaleHours?: number;
}) {
  const maxH = Math.max(minScaleHours, ...rows.map((r) => Math.ceil((r.value ?? 0) / 60)));
  const step = maxH <= 4 ? 1 : maxH <= 8 ? 2 : maxH <= 16 ? 4 : 6;
  const top = Math.ceil(maxH / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);

  return (
    <div className="flex flex-col gap-2">
      <ol className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.key} className="grid grid-cols-[3.75rem_1fr_4.5rem] items-center gap-2">
            <span className="text-sm font-bold capitalize leading-tight">{r.label}</span>
            {r.value == null ? (
              <span
                className="h-4 rounded-r-[4px] border border-dashed border-line"
                aria-label={`${r.label}: sin dato`}
              />
            ) : (
              <span className="relative h-4 bg-tint" role="img" aria-label={`${r.label}: ${format(r.value)}`}>
                <span
                  className={`absolute inset-y-0 left-0 rounded-r-[4px] ${barClass}`}
                  style={{
                    width: `${Math.min(100, (r.value / (top * 60)) * 100)}%`,
                  }}
                />
              </span>
            )}
            <span className={`text-right text-xs font-bold tabular-nums ${r.value == null ? "text-muted" : ""}`}>
              {r.value == null ? "sin dato" : format(r.value)}
            </span>
          </li>
        ))}
      </ol>
      {/* Eje en horas, alineado con la columna de las barras */}
      <div className="grid grid-cols-[3.75rem_1fr_4.5rem] gap-2" aria-hidden>
        <span />
        <div className="relative h-4 border-t border-line">
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute top-0.5 -translate-x-1/2 whitespace-nowrap text-[10px] font-semibold text-muted first:translate-x-0 last:-translate-x-full"
              style={{ left: `${(t / top) * 100}%` }}
            >
              {t} h
            </span>
          ))}
        </div>
        <span />
      </div>
    </div>
  );
}

/** "7 h 25" — formato corto para las barras. */
export function shortDuration(m: number): string {
  const h = Math.floor(m / 60);
  const min = m % 60;
  if (!h) return `${min} min`;
  return min ? `${h} h ${String(min).padStart(2, "0")}` : `${h} h`;
}

/** Focos a mostrar en un gráfico: los que tienen datos y los activos, en orden. */
export function chartFocos(focos: Foco[], ...records: PerSector<number>[]): Foco[] {
  const used = new Set(records.flatMap((r) => Object.keys(r).filter((k) => r[k] > 0)));
  const ids = new Set([...focos.filter((f) => !f.archived_at).map((f) => f.id), ...used]);
  return [...ids].map((id) => focoById(focos, id)).sort((a, b) => a.sort - b.sort);
}
