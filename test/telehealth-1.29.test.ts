import { readFileSync } from "node:fs";
import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";

const dir = join(__dirname, "..", "events");
const load = (f: string) => JSON.parse(readFileSync(join(dir, f), "utf8"));
const idx = load("index.json") as { events: { type: string; file: string; producer: string; aggregateType: string; status: string }[] };
const TYPES = ["telehealth.session.created", "telehealth.session.started", "telehealth.session.ended", "telehealth.session.missed"];

describe("1.29.0 Clinic telehealth session events (G-P1-03)", () => {
  const ajv = new Ajv2020({ strict: false, allErrors: true });
  addFormats(ajv);
  ajv.addSchema(load("envelope.schema.json"));
  const compiled = new Map<string, ReturnType<typeof ajv.compile>>();
  const validator = (t: string) => { if (!compiled.has(t)) compiled.set(t, ajv.compile(load(`${t}.schema.json`))); return compiled.get(t)!; };

  it("1.31.0: each carries a PascalCase alias for the vertical-framework manifest; the dotted wire name stays the type", () => {
    const want: Record<string, string> = { "telehealth.session.created": "TelehealthSessionCreated", "telehealth.session.started": "TelehealthSessionStarted", "telehealth.session.ended": "TelehealthSessionEnded", "telehealth.session.missed": "TelehealthSessionMissed" };
    for (const t of TYPES) {
      const e = idx.events.find((x) => x.type === t) as { aliases?: string[] };
      expect(e.aliases).toEqual([want[t]]);
      expect(load(`${t}.schema.json`).properties.type).toEqual({ enum: [t, want[t]] });
    }
  });

  it("are registered under the Clinic's wire names, producer kiorly-clinic, draft", () => {
    for (const t of TYPES) {
      const e = idx.events.find((x) => x.type === t);
      expect(e, t).toBeTruthy();
      expect([e!.file, e!.producer, e!.aggregateType, e!.status]).toEqual([t, "kiorly-clinic", "TelehealthSession", "v2-draft"]);
    }
  });

  it("examples validate; payloads are closed and a missed session never charges the patient", () => {
    for (const t of TYPES) {
      const v = validator(t);
      const ex = load(`examples/${t}.example.json`);
      expect(v(ex), JSON.stringify(v.errors)).toBe(true);
      expect(v({ ...ex, data: { ...ex.data, patientName: "x" } })).toBe(false);
    }
    const missed = validator("telehealth.session.missed");
    const ex = load("examples/telehealth.session.missed.example.json");
    expect(missed({ ...ex, data: { ...ex.data, patientCharged: true } })).toBe(false);
  });

  it("validate exactly what the Clinic builders produce (payload shape copied from apps/api/src/telehealth/telehealth-events.ts)", () => {
    const base = { sessionId: "s1", appointmentId: "a1", clinicId: "c1", externalReference: null, serviceLocation: "VIDEO", visitType: "TELEHEALTH", aggregateType: "TelehealthSession", aggregateId: "s1" };
    const env = (type: string, data: Record<string, unknown>) => ({ eventId: "e1", type, aggregateType: "TelehealthSession", aggregateId: "s1", target: "KIORLY", occurredAt: "2027-03-04T10:00:00.000Z", data: { ...base, ...data } });
    const cases: [string, Record<string, unknown>][] = [
      ["telehealth.session.created", { status: "SCHEDULED", mode: "VIDEO", linkVersion: 1, joinUrl: "https://app.example/v/t", opensAt: "2027-03-04T09:50:00.000Z", closesAt: "2027-03-04T11:30:00.000Z" }],
      ["telehealth.session.started", { status: "ACTIVE", startedAt: "2027-03-04T10:00:00.000Z" }],
      ["telehealth.session.ended", { status: "ENDED", endedAt: "2027-03-04T10:20:00.000Z", endReason: "DISCONNECTED", attended: false }],
      ["telehealth.session.missed", { status: "MISSED", missedAt: "2027-03-04T11:30:00.000Z", absentParty: "PATIENT", patientCharged: false, needsStaffReview: false }],
    ];
    for (const [t, d] of cases) {
      const v = validator(t);
      expect(v(env(t, d)), `${t} ${JSON.stringify(v.errors)}`).toBe(true);
    }
  });
});
