import type { Sector } from "./types";

/**
 * Focos configurables (PER-154, PER-155): categorías a las que se dedica cada
 * PoM (ej. "Driven By People"). Los crea el usuario; nunca se borran, se archivan.
 */

/** Colores disponibles: tonos de la paleta de marca. Cada uno lleva además su textura en los gráficos. */
export const FOCO_COLORS = ["violeta", "turquesa", "noche", "indigo", "petroleo", "gris"] as const;
export type FocoColor = (typeof FOCO_COLORS)[number];

export const FOCO_COLOR_LABELS: Record<FocoColor, string> = {
  violeta: "Violeta",
  turquesa: "Turquesa",
  noche: "Noche",
  indigo: "Índigo",
  petroleo: "Petróleo",
  gris: "Gris",
};

export const MAX_ACTIVE_FOCOS = 8;
export const MAX_FOCO_NAME = 40;

export interface Foco {
  id: Sector;
  name: string;
  color: FocoColor;
  sort: number;
  /** Meta diaria en minutos (anillo del día), o null si no tiene. */
  daily_goal_minutes: number | null;
  archived_at: string | null;
}

export const isFocoColor = (v: unknown): v is FocoColor => FOCO_COLORS.includes(v as FocoColor);

/** Focos activos (no archivados), en orden. */
export const activeFocos = (focos: Foco[]) =>
  focos.filter((f) => !f.archived_at).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));

/** Busca un foco por id; si no existe (dato viejo), devuelve uno genérico para no romper la pantalla. */
export function focoById(focos: Foco[], id: Sector): Foco {
  return (
    focos.find((f) => f.id === id) ?? {
      id,
      name: "Foco sin nombre",
      color: "gris",
      sort: 999,
      daily_goal_minutes: null,
      archived_at: null,
    }
  );
}

export type FocoInput = {
  id: string;
  name: string;
  color: string;
  daily_goal_minutes: number | null;
  archived: boolean;
  /** true si es nuevo (todavía no está en la base). */
  isNew?: boolean;
};

/**
 * Valida la lista completa de focos que se va a guardar. Los existentes no se
 * pueden quitar (solo archivar); el orden de la lista es el orden de los focos.
 */
export function validateFocos(
  input: unknown,
  existingIds: string[],
): { ok: true; focos: FocoInput[] } | { ok: false; error: string } {
  if (!Array.isArray(input)) return { ok: false, error: "Lista de focos inválida." };
  const out: FocoInput[] = [];
  const names = new Set<string>();
  const ids = new Set<string>();
  for (const raw of input) {
    const f = raw as Partial<FocoInput>;
    const id = typeof f.id === "string" ? f.id : "";
    if (!/^[a-z0-9-]{1,40}$/.test(id) || ids.has(id)) return { ok: false, error: "Foco inválido." };
    ids.add(id);
    const name = typeof f.name === "string" ? f.name.trim().replace(/\s+/g, " ") : "";
    if (!name || name.length > MAX_FOCO_NAME)
      return { ok: false, error: `Cada foco necesita un nombre (hasta ${MAX_FOCO_NAME} caracteres).` };
    const key = name.toLocaleLowerCase("es");
    if (names.has(key)) return { ok: false, error: `Hay dos focos llamados "${name}".` };
    names.add(key);
    if (!isFocoColor(f.color)) return { ok: false, error: `Elegí un color para "${name}".` };
    const goal = f.daily_goal_minutes;
    if (goal != null && (!Number.isInteger(goal) || goal < 5 || goal > 1440))
      return { ok: false, error: `"${name}": la meta diaria va de 5 minutos a 24 horas.` };
    out.push({
      id,
      name,
      color: f.color,
      daily_goal_minutes: goal ?? null,
      archived: f.archived === true,
      isNew: !existingIds.includes(id),
    });
  }
  for (const id of existingIds) if (!ids.has(id)) return { ok: false, error: "No se puede quitar un foco: archivalo." };
  const active = out.filter((f) => !f.archived).length;
  if (active === 0) return { ok: false, error: "Tiene que quedar al menos un foco activo." };
  if (active > MAX_ACTIVE_FOCOS) return { ok: false, error: `Podés tener hasta ${MAX_ACTIVE_FOCOS} focos activos.` };
  return { ok: true, focos: out };
}

/** "5 h", "1 h 30 min", "45 min". */
export function formatGoal(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}
