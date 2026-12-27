import { describe, expect, it } from "vitest";
import {
  PROJECTION_STATES,
  ProjectionError,
  isProjectionState,
  projectionFromOwner,
  projectionOk,
  projectionZero,
} from "../src/admin-projection.js";

const meta = {
  source: "marketplace",
  sourceVersion: "src-1",
  observedAt: "2026-12-27T00:00:00Z",
  ageSeconds: 0,
  completeness: "complete" as const,
};

describe("kc:admin-projection@1", () => {
  it("closes the state set to the seven A1 names", () => {
    expect([...PROJECTION_STATES]).toEqual(["ok", "zero", "unknown", "unavailable", "partial", "stale", "unauthorized"]);
    expect(isProjectionState("empty")).toBe(false);
    expect(isProjectionState("zero")).toBe(true);
  });

  it("ok carries the owner value and the supplied metadata", () => {
    const p = projectionOk({ count: 3 }, meta);
    expect(p).toMatchObject({ state: "ok", value: { count: 3 }, source: "marketplace", sourceVersion: "src-1", ageSeconds: 0 });
  });

  it("zero means the owner answered none and carries no value", () => {
    const p = projectionZero(meta);
    expect(p.state).toBe("zero");
    expect(p.value).toBeUndefined();
    expect(p.state).not.toBe("unavailable");
  });

  it("a missing owner answer cannot build ok or zero", () => {
    expect(() => projectionFromOwner({ answered: false, state: "ok", value: 0, meta })).toThrow(ProjectionError);
    expect(() => projectionFromOwner({ answered: false, state: "zero", meta })).toThrow(/cannot be ok or zero/);
    const missing = projectionFromOwner<number>({ answered: false, state: "unavailable", meta: { ...meta, reason: "owner timeout", completeness: "unknown" } });
    expect(missing.state).toBe("unavailable");
    expect(missing.value).toBeUndefined();
    expect(missing.state === "zero" || missing.value === 0).toBe(false);
  });

  it("negative fixture: unavailable is not interchangeable with zero", () => {
    const down = projectionFromOwner<number>({ answered: false, state: "unavailable", meta });
    const none = projectionFromOwner<number>({ answered: true, state: "zero", meta });
    expect(down.state).not.toBe(none.state);
    expect(down.value).toBeUndefined();
    expect(none.value).toBeUndefined();
  });

  it("an answered owner is not unavailable; ok requires a value; zero carries none", () => {
    expect(() => projectionFromOwner({ answered: true, state: "unavailable", meta })).toThrow(/not unavailable/);
    expect(() => projectionFromOwner({ answered: true, state: "ok", meta })).toThrow(/requires a value/);
    expect(() => projectionFromOwner({ answered: true, state: "zero", value: 0, meta })).toThrow(/carries no value/);
  });

  it("rejects a missing source or a negative age; does not invent observedAt", () => {
    expect(() => projectionOk(1, { ...meta, source: "" })).toThrow(ProjectionError);
    expect(() => projectionOk(1, { ...meta, ageSeconds: -1 })).toThrow(/ageSeconds/);
  });

  it("partial and stale and unauthorized stay distinct from ok", () => {
    for (const state of ["partial", "stale", "unauthorized", "unknown"] as const) {
      const p = projectionFromOwner({ answered: state !== "unauthorized" && state !== "unknown", state, value: state === "partial" || state === "stale" ? 4 : undefined, meta });
      expect(p.state).toBe(state);
      expect(p.state).not.toBe("ok");
    }
  });
});
