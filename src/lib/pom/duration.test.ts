import { describe, expect, it } from "vitest";
import { xpForMinutes } from "./game";
import { isPomDuration, pomLengthMinutes, POM_DURATIONS } from "./session";
import { summarizeDay } from "./summary";
import type { PomSession } from "./types";

const now = new Date("2026-11-29T20:00:00.000Z");

function pom(start: string, minutes: number, extra: Partial<PomSession> = {}): PomSession {
  const s = new Date(start);
  return {
    id: start,
    sector: "dbp",
    sector_suggested: null,
    objective: "x",
    started_at: s.toISOString(),
    ends_at: new Date(s.getTime() + minutes * 60_000).toISOString(),
    discarded_at: null,
    rating: null,
    rating_note: null,
    rated_at: null,
    pom_day: "2026-11-29",
    interrupted_at: null,
    interruption_note: null,
    created_at: "",
    ...extra,
  };
}

describe("duración flexible (PER-158, PER-159)", () => {
  it("solo acepta 15, 20, 30 o 40 minutos", () => {
    expect(POM_DURATIONS).toEqual([15, 20, 30, 40]);
    expect([15, 20, 30, 40].every(isPomDuration)).toBe(true);
    expect([0, 25, 45, "40", null].some(isPomDuration)).toBe(false);
  });

  it("mide la duración de cada bloque", () => {
    expect(pomLengthMinutes(pom("2026-11-29T13:00:00Z", 15))).toBe(15);
    expect(pomLengthMinutes(pom("2026-11-29T13:00:00Z", 40))).toBe(40);
  });

  it("el XP es proporcional: 40 min suma lo de siempre y 15 suma menos", () => {
    expect([40, 30, 20, 15].map(xpForMinutes)).toEqual([10, 8, 5, 4]);
  });

  it("suma minutos dedicados por foco y aparte los interrumpidos", () => {
    const poms = [
      pom("2026-11-29T13:00:00Z", 15),
      pom("2026-11-29T14:00:00Z", 30, { sector: "casa" }),
      pom("2026-11-29T15:00:00Z", 40, { interrupted_at: "2026-11-29T15:12:00.000Z", interruption_note: "llamada" }),
    ];
    const s = summarizeDay("2026-11-29", poms, [], [], now);
    expect(s.completedMinutes).toEqual({ dbp: 15, casa: 30 });
    expect(s.completedMinutesTotal).toBe(45);
    expect(s.interruptedMinutes).toEqual({ dbp: 12 });
    expect(s.interruptedMinutesTotal).toBe(12);
  });
});
