import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION, validateEvent } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));

describe("1.37.0 (additive, G-P1-07): Kiorly Lab emits PatientIdentityMerged behind lab.identity_events", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); });
  it("the index lists the Lab among the producers; the schema and the 1.36 example are unchanged", () => {
    const e = json("events/index.json").events.find((x: { type: string }) => x.type === "PatientIdentityMerged");
    expect(e.producer).toBe("kiorly-clinic");
    expect(e.producers).toEqual(expect.arrayContaining(["kiorly-clinic", "kiorly-lab"])); // 1.38.0 adds kiorly-pharmacy
    expect(validateEvent("PatientIdentityMerged", json("events/examples/PatientIdentityMerged.example.json")).valid).toBe(true);
  });
  it("lab.identity_events is catalogued for kiorly-lab, launch-locked, depending on lab.module", () => {
    const cat = json("flags/catalogue.json");
    const f = (cat.flags ?? cat).find((x: { key: string }) => x.key === "lab.identity_events");
    expect([f.product, f.launchLocked, f.class, f.dependsOn]).toEqual(["kiorly-lab", true, "Launch-locked", ["lab.module"]]);
  });
});
