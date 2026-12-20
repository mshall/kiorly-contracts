import { describe, expect, it } from "vitest";
import { COMMS_TEMPLATE_CATALOGUE, CONTRACTS_VERSION, checkTemplateVariables, templateKeyFor } from "../src/index.js";

// 1.60.0: Radiology and Pharmacy get the hub templates Dental already uses (one product-neutral wording per purpose, the organisation as a variable; the hub registers
// `<prefix>.<template>` for every product). Before, templateKeyFor returned undefined for them, so their sends fell back to TEMPLATE_UNKNOWN.
describe("1.60.0 hub templates for Radiology and Pharmacy", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("Radiology: waitlist offer, recall reminder and review invitation", () => {
    expect(templateKeyFor("kiorly-radiology", "WAITLIST_OFFER")).toBe("radiology.waitlist_offer");
    expect(templateKeyFor("kiorly-radiology", "RECALL_REMINDER")).toBe("radiology.recall_reminder");
    expect(templateKeyFor("kiorly-radiology", "REVIEW_INVITATION")).toBe("radiology.review_invitation");
    expect(checkTemplateVariables("radiology.waitlist_offer", "WAITLIST_OFFER", { org: "Demo Imaging", date: "4 March 2027" })?.code).toBe("TEMPLATE_VARIABLE_MISSING"); // time is required
    expect(checkTemplateVariables("radiology.waitlist_offer", "WAITLIST_OFFER", { org: "Demo Imaging", date: "4 March 2027", time: "10:30" })).toBeNull();
    expect(checkTemplateVariables("radiology.recall_reminder", "RECALL_REMINDER", { org: "Demo Imaging" })).toBeNull();
  });
  it("Pharmacy: review invitation (recall reminder already allowed)", () => {
    expect(templateKeyFor("kiorly-pharmacy", "REVIEW_INVITATION")).toBe("pharmacy.review_invitation");
    expect(templateKeyFor("kiorly-pharmacy", "RECALL_REMINDER")).toBe("pharmacy.recall_reminder");
  });
  it("Dental keeps its keys and every template stays purpose-only (organisation, dates, times; no patient data)", () => {
    for (const p of ["WAITLIST_OFFER", "RECALL_REMINDER", "REVIEW_INVITATION"]) expect(templateKeyFor("kiorly-dental", p)).toBe(`dental.${COMMS_TEMPLATE_CATALOGUE.find((t) => t.purpose === p)!.template}`);
    for (const p of ["WAITLIST_OFFER", "RECALL_REMINDER", "REVIEW_INVITATION"]) for (const v of Object.values(COMMS_TEMPLATE_CATALOGUE.find((t) => t.purpose === p)!.variables)) expect(["orgName", "date", "time", "linkToken"]).toContain(v); // 1.61.0: the review invitation may carry a signed survey link
  });
});
