import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { CONTRACTS_VERSION } from "../src/index.js";

const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const NEW = ["RadiologyReferralIssued", "RadiologyReferralCancelled", "RadiologyReferralSuperseded", "RadiologyReportReleased", "RadiologyCriticalFindingEscalated"];

describe("Radiology programme contract additions 1.19.0 (additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); expect(json("package.json").version).toMatch(/^2\.\d+\.\d+$|^1\.(19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("events are indexed with schema and example", () => {
    const idx = json("events/index.json").events ?? json("events/index.json");
    for (const t of NEW) {
      expect((idx as any[]).some((e) => e.type === t), t).toBe(true);
      expect(json(`events/${t}.schema.json`).title).toBe(t);
      expect(json(`events/examples/${t}.example.json`).type).toBe(t);
    }
  });
  it("no event carries clinical text, names or contacts, and the referral reference never travels", () => {
    const banned = /^(findings|impression|indication|content|text|name|patientName|phone|email|address|reference|nationalId)$/i;
    for (const t of NEW) {
      const props = Object.keys(json(`events/${t}.schema.json`).properties.data.properties);
      for (const k of props) expect(banned.test(k), `${t}.${k}`).toBe(false);
    }
  });
  it("earlier event schemas are untouched (additive only)", () => {
    expect(json("events/LabOrderIssued.schema.json").title).toBe("LabOrderIssued");
    expect(json("events/PrescriptionIssued.schema.json").title).toBe("PrescriptionIssued");
  });
});
