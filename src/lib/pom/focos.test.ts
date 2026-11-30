import { describe, expect, it } from "vitest";
import { activeFocos, formatGoal, validateFocos, type Foco } from "./focos";

const f = (id: string, extra: Partial<{ name: string; color: string; daily_goal_minutes: number | null; archived: boolean }> = {}) => ({
  id,
  name: id,
  color: "violeta",
  daily_goal_minutes: null,
  archived: false,
  ...extra,
});

describe("focos configurables (PER-155)", () => {
  it("acepta una lista válida y marca los nuevos", () => {
    const res = validateFocos([f("dbp", { daily_goal_minutes: 300 }), f("f-abc123", { name: "Casa" })], ["dbp"]);
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.focos.map((x) => x.isNew)).toEqual([false, true]);
  });

  it("no permite quitar un foco existente: hay que archivarlo", () => {
    const res = validateFocos([f("dbp")], ["dbp", "estudio"]);
    expect(res).toEqual({ ok: false, error: "No se puede quitar un foco: archivalo." });
    expect(validateFocos([f("dbp"), f("estudio", { archived: true })], ["dbp", "estudio"]).ok).toBe(true);
  });

  it("valida nombres únicos, color, meta y cantidad de activos", () => {
    expect(validateFocos([f("a", { name: "Casa" }), f("b", { name: "casa" })], []).ok).toBe(false);
    expect(validateFocos([f("a", { name: " " })], []).ok).toBe(false);
    expect(validateFocos([f("a", { color: "rojo" })], []).ok).toBe(false);
    expect(validateFocos([f("a", { daily_goal_minutes: 2 })], []).ok).toBe(false);
    expect(validateFocos([f("a", { archived: true })], []).ok).toBe(false); // al menos uno activo
    expect(validateFocos(Array.from({ length: 9 }, (_, i) => f(`f-${i}`)), []).ok).toBe(false);
    expect(validateFocos([f("A_mal")], []).ok).toBe(false);
  });

  it("ordena los activos y formatea metas", () => {
    const list: Foco[] = [
      { id: "b", name: "B", color: "gris", sort: 1, daily_goal_minutes: null, archived_at: null },
      { id: "a", name: "A", color: "gris", sort: 0, daily_goal_minutes: null, archived_at: null },
      { id: "x", name: "X", color: "gris", sort: 0, daily_goal_minutes: null, archived_at: "2026-11-01T00:00:00.000Z" },
    ];
    expect(activeFocos(list).map((x) => x.id)).toEqual(["a", "b"]);
    expect([45, 60, 90, 300].map(formatGoal)).toEqual(["45 min", "1 h", "1 h 30 min", "5 h"]);
  });
});
