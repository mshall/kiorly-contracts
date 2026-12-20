import { describe, expect, it } from "vitest";
import { COMMS_DEEP_LINK_KINDS, COMMS_TEMPLATE_CATALOGUE, CONTRACTS_VERSION, checkTemplateVariables, validateCommunicationRequest } from "../src/index.js";

// 1.61.0: a review invitation can carry the survey. Deep-link kind SURVEY (ref = opaque signed survey token) and an optional `link` variable on REVIEW_INVITATION,
// so in hub-primary mode the patient can open the survey. Additive: an invitation without a link renders as before.
describe("1.61.0 survey deep link for review invitations", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); });
  it("SURVEY is a deep-link kind and the review invitation takes an optional link", () => {
    expect(COMMS_DEEP_LINK_KINDS).toContain("SURVEY");
    const t = COMMS_TEMPLATE_CATALOGUE.find((x) => x.purpose === "REVIEW_INVITATION")!;
    expect(t.variables).toEqual({ org: "orgName", link: "linkToken" });
    expect(t.required).toEqual(["org"]);
    expect(checkTemplateVariables("pharmacy.review_invitation", "REVIEW_INVITATION", { org: "Demo Pharmacy", link: "svy_abcdef123456" })).toBeNull();
    expect(checkTemplateVariables("pharmacy.review_invitation", "REVIEW_INVITATION", { org: "Demo Pharmacy" })).toBeNull(); // unchanged without a link
    expect(checkTemplateVariables("pharmacy.review_invitation", "REVIEW_INVITATION", { org: "Demo Pharmacy", link: "not a token!" })?.code).toBeTruthy();
  });
  it("a request with deepLink SURVEY validates", () => {
    const r = validateCommunicationRequest({ idempotencyKey: "fb_1:invite", orgId: "org_1", purpose: "REVIEW_INVITATION", templateKey: "pharmacy.review_invitation", recipient: { ref: "p1", kind: "PATIENT", phone: "+201000000001" }, consent: { basis: "OPTED_IN" }, variables: { org: "Demo Pharmacy" }, deepLink: { kind: "SURVEY", ref: "svy_abcdef123456" } });
    expect(r.valid).toBe(true);
  });
});
