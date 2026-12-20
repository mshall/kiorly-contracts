import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  COMMS_CHANNELS, COMMS_ERROR_CODES, COMMS_FAILURE_CODES, COMMS_PURPOSES, CONTRACTS_VERSION, FLAG_CATALOGUE, commsIdempotencyKey, plannedChain, purposeOf,
  requiresLocalFallback, signControlPlaneRequest, COMMS_TEMPLATE_CATALOGUE, COMMS_VARIABLE_TYPES, templateKeyFor, checkTemplateVariables, validateCommunicationRequest, validateEvent, validateOptOutRequest, verifyControlPlaneRequest,
} from "../src/index.js";
const json = (p: string) => JSON.parse(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const NOW = Date.parse("2027-03-04T09:00:00.000Z");
const base = () => ({
  idempotencyKey: "appt_01JF9B:reminder:24h", orgId: "org_1", purpose: "APPOINTMENT_REMINDER", templateKey: "clinic.appointment_reminder", locale: "ar",
  recipient: { ref: "pat_1", kind: "PATIENT", phone: "+201001234567" }, variables: { time: "10:30", clinic: "Al Nour" }, consent: { basis: "TRANSACTIONAL" },
  expiresAt: "2027-03-05T10:30:00.000Z",
});

describe("single communication layer 1.28.0 (ADR-101, additive)", () => {
  it("version", () => { expect(CONTRACTS_VERSION).toMatch(/^2\.\d+\.\d+$|^1\.(28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\.\d+$/); expect(json("package.json").version).toMatch(/^2\.\d+\.\d+$|^1\.(28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56|57|58|59|60|61|62|63|64|65|66|67|68|69|70|71|72|73|74|75|76|77|78|79|80|81|82|83|84|85|86|87|88|89|90|91|92|93|94|95|96|97|98|99)\./); });

  it("purpose catalogue: unique codes, chains inside the channel list, SAFETY needs a local fallback, MARKETING never fails over", () => {
    const codes = COMMS_PURPOSES.map((p) => p.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const p of COMMS_PURPOSES) {
      expect(p.chain.length).toBeGreaterThan(0);
      for (const c of p.chain) expect(COMMS_CHANNELS).toContain(c);
      if (p.class === "MARKETING") { expect(p.chain.length).toBe(1); expect(p.consent).toBe("OPT_IN_REQUIRED"); }
      expect(p.localFallbackRequired).toBe(p.class === "SAFETY");
    }
    expect(requiresLocalFallback("SAFETY_ALERT")).toBe(true);
    expect(requiresLocalFallback("OTP")).toBe(false);
    expect(purposeOf("OTP")!.chain).toEqual(["WHATSAPP", "SMS"]);
    expect(purposeOf("RECEIPT")!.chain[0]).toBe("EMAIL");
  });

  it("a valid request passes; schema and catalogue rules refuse the rest with closed codes and value-free messages", () => {
    expect(validateCommunicationRequest(base(), { product: "kiorly-clinic", now: NOW })).toEqual({ valid: true, errors: [] });
    const bad = validateCommunicationRequest({ ...base(), recipient: { ref: "pat_1", kind: "PATIENT", phone: "01001234567" } }, { now: NOW });
    expect(bad.code).toBe("VALIDATION_FAILED");
    expect(bad.errors.join(" ")).not.toContain("01001234567");
    expect(validateCommunicationRequest({ ...base(), body: "free text" }, { now: NOW }).code).toBe("VALIDATION_FAILED");
    expect(validateCommunicationRequest({ ...base(), purpose: "RESULT_READY" }, { product: "kiorly-pharmacy", now: NOW }).code).toBe("PURPOSE_NOT_ALLOWED");
    expect(validateCommunicationRequest({ ...base(), channels: ["EMAIL"] }, { now: NOW }).code).toBe("CHANNEL_NOT_ALLOWED");
    expect(validateCommunicationRequest({ ...base(), purpose: "MARKETING", templateKey: "clinic.campaign" }, { now: NOW }).code).toBe("CONSENT_REQUIRED");
    expect(validateCommunicationRequest({ ...base(), purpose: "SAFETY_ALERT", recipient: { ref: "u1", kind: "STAFF", phone: "+201001234567" } }, { now: NOW }).code).toBe("CONSENT_REQUIRED");
    expect(validateCommunicationRequest({ ...base(), recipient: { ref: "pat_1", kind: "PATIENT" } }, { now: NOW }).code).toBe("RECIPIENT_UNREACHABLE");
    expect(validateCommunicationRequest({ ...base(), expiresAt: "2027-03-01T00:00:00.000Z" }, { now: NOW }).code).toBe("EXPIRED");
    expect(validateCommunicationRequest({ ...base(), variables: { "bad key": "x" } }, { now: NOW }).code).toBe("VALIDATION_FAILED");
    expect(validateCommunicationRequest({ ...base(), idempotencyKey: "short" }, { now: NOW }).code).toBe("VALIDATION_FAILED");
  });

  it("planned chain: request restriction, then recipient preference inside the chain, MARKETING one channel", () => {
    expect(plannedChain("OTP")).toEqual(["WHATSAPP", "SMS"]);
    expect(plannedChain("OTP", { preferred: ["SMS", "EMAIL"] })).toEqual(["SMS", "WHATSAPP"]);
    expect(plannedChain("RESULT_READY", { channels: ["SMS", "PUSH"] })).toEqual(["SMS", "PUSH"]);
    expect(plannedChain("MARKETING", { channels: ["WHATSAPP"] })).toEqual(["WHATSAPP"]);
    expect(plannedChain("NOPE")).toEqual([]);
    expect(commsIdempotencyKey("appt 1", "reminder", 24)).toBe("appt_1:reminder:24");
  });

  it("opt-out request validates", () => {
    expect(validateOptOutRequest({ orgId: "org_1", recipient: { ref: "pat_1" }, channel: "ALL", scope: "MARKETING", source: "PRODUCT" }).valid).toBe(true);
    expect(validateOptOutRequest({ orgId: "org_1", recipient: { ref: "pat_1" }, channel: "FAX", scope: "MARKETING", source: "PRODUCT" }).valid).toBe(false);
  });

  it("five events: examples validate, required fields enforced, no contact data or text accepted, personal-looking variable keys refused", () => {
    for (const t of ["CommunicationRequested", "CommunicationDelivered", "CommunicationRead", "CommunicationFailed", "CommunicationOptOutRecorded"]) {
      const ex = json(`events/examples/${t}.example.json`);
      expect(validateEvent(t, ex).valid, t).toBe(true);
      expect(validateEvent(t, { ...ex, data: { ...ex.data, phone: "+201001234567" } }).valid, `${t} phone`).toBe(false);
    }
    const req = json("events/examples/CommunicationRequested.example.json");
    for (const k of ["idempotencyKey", "orgId", "purpose", "templateKey", "recipientRef", "recipientKind", "consentBasis"]) {
      const { [k]: _o, ...rest } = req.data;
      expect(validateEvent("CommunicationRequested", { ...req, data: rest }).valid, `without ${k}`).toBe(false);
    }
    for (const key of ["patientName", "phone", "resultValue", "drugName", "notes", "messageText"]) expect(validateEvent("CommunicationRequested", { ...req, data: { ...req.data, variables: { [key]: "x" } } }).valid, key).toBe(false);
    const failed = json("events/examples/CommunicationFailed.example.json");
    expect(validateEvent("CommunicationFailed", { ...failed, data: { ...failed.data, failureCode: "MAYBE" } }).valid).toBe(false);
    for (const c of COMMS_FAILURE_CODES) expect(validateEvent("CommunicationFailed", { ...failed, data: { ...failed.data, failureCode: c } }).valid, c).toBe(true);
  });

  it("OpenAPI: operations, product-key HMAC on every path, closed error catalogue, product webhooks", () => {
    const spec = json("openapi/kiorly-communications.v1.openapi.json");
    const ops = Object.values<any>(spec.paths).flatMap((i) => Object.values<any>(i)).map((o) => o.operationId);
    expect(ops).toEqual(expect.arrayContaining(["commsCreateRequest", "commsGetRequest", "commsGetRequestByKey", "commsCancelRequest", "commsRecordOptOut", "commsListPurposes", "commsGetUsage"]));
    for (const item of Object.values<any>(spec.paths)) for (const op of Object.values<any>(item)) expect(op.parameters.map((p: any) => p.$ref ?? p.name)).toEqual(expect.arrayContaining(["#/components/parameters/ProductKey", "#/components/parameters/Signature"]));
    expect(Object.keys(spec.webhooks)).toEqual(["communicationStatus", "communicationReply", "recipientLookup"]);
    expect(spec.components.schemas.Error.properties.code.enum).toEqual(Object.keys(COMMS_ERROR_CODES));
    for (const [code, e] of Object.entries(COMMS_ERROR_CODES)) expect([400, 401, 403, 404, 409, 413, 422, 429, 503], code).toContain(e.http);
    expect(spec.components.schemas.CommunicationRequest.properties).not.toHaveProperty("body");
  });

  it("signing is the existing product-key scheme (no new crypto): sign and verify round trip, tamper fails", () => {
    const body = JSON.stringify(base());
    const s = signControlPlaneRequest({ productKey: "pk_clinic", productSecret: "s3cret", method: "POST", path: "/api/v1/comms/v1/requests", body, timestamp: NOW, nonce: "n_0123456789abcdef" });
    expect(s.headers["X-Kiorly-Product-Key"]).toBe("pk_clinic");
    expect(Object.keys(s.headers)).not.toContain("X-Kiorly-Client-Secret");
    expect(verifyControlPlaneRequest({ headers: s.headers, method: "POST", path: "/api/v1/comms/v1/requests?x=1", body, secret: "s3cret", now: NOW }).ok).toBe(true);
    expect(verifyControlPlaneRequest({ headers: s.headers, method: "POST", path: "/api/v1/comms/v1/requests", body: body + " ", secret: "s3cret", now: NOW }).ok).toBe(false);
  });

  it("six flags, all launch-locked (effective OFF), product flags depend on the ingress flag", () => {
    const keys = ["kiorly.comms_ingress", "clinic.comms_via_hub", "pharmacy.comms_via_hub", "lab.comms_via_hub", "radiology.comms_via_hub", "dental.comms_via_hub"];
    for (const k of keys) {
      const f = FLAG_CATALOGUE.find((x) => x.key === k);
      expect(f, k).toBeTruthy();
      expect(f!.launchLocked, k).toBe(true);
      if (k !== "kiorly.comms_ingress") expect(f!.dependsOn as readonly string[], k).toContain("kiorly.comms_ingress");
    }
  });

  it("1.27 payloads still validate", () => { expect(validateEvent("PrescriptionIssued", json("events/examples/PrescriptionIssued.example.json")).valid).toBe(true); });
});

describe("1.32.0 supplier purpose (additive)", () => {
  it("SUPPLIER_ORDER: e-mail then WhatsApp, supplier recipients, never for patients' products that have no suppliers", () => {
    const p = purposeOf("SUPPLIER_ORDER")!;
    expect(p.chain).toEqual(["EMAIL", "WHATSAPP"]);
    expect(p.products).toEqual(["kiorly-pharmacy", "kiorly-lab", "kiorly-dental"]); // unchanged by 1.60.0
    const r = { idempotencyKey: "po_01JF9B:send:1", orgId: "org_1", purpose: "SUPPLIER_ORDER", templateKey: "pharmacy.purchase_order", recipient: { ref: "sup_1", kind: "SUPPLIER", email: "orders@example.com" }, variables: { poNumber: "PO-1042" }, consent: { basis: "TRANSACTIONAL" } };
    expect(validateCommunicationRequest(r, { product: "kiorly-pharmacy", now: NOW })).toEqual({ valid: true, errors: [] });
    expect(validateCommunicationRequest(r, { product: "kiorly-clinic", now: NOW }).code).toBe("PURPOSE_NOT_ALLOWED");
  });
});

describe("1.33.0 template catalogue (additive): one key per purpose per product, no channel suffix", () => {
  it("every non-ops purpose has exactly one template; variable types exist; required are declared", () => {
    const ops = ["MARKETING", "CONVERSATIONAL_REPLY"];
    for (const p of COMMS_PURPOSES) {
      const n = COMMS_TEMPLATE_CATALOGUE.filter((t) => t.purpose === p.code).length;
      expect(n, p.code).toBe(ops.includes(p.code) ? 0 : 1);
    }
    for (const t of COMMS_TEMPLATE_CATALOGUE) {
      for (const ty of Object.values(t.variables)) expect(Object.keys(COMMS_VARIABLE_TYPES)).toContain(ty);
      for (const r of t.required) expect(Object.keys(t.variables)).toContain(r);
      for (const k of Object.keys(t.variables)) expect(k).not.toMatch(/name/i);
    }
  });
  it("templateKeyFor and checkTemplateVariables agree with the hub's rules", () => {
    expect(templateKeyFor("kiorly-clinic", "APPOINTMENT_REMINDER")).toBe("clinic.appointment_reminder");
    expect(templateKeyFor("kiorly-pharmacy", "SUPPLIER_ORDER")).toBe("pharmacy.supplier_order");
    expect(templateKeyFor("kiorly-clinic", "SUPPLIER_ORDER")).toBeUndefined();
    expect(templateKeyFor("kiorly-clinic", "MARKETING")).toBeUndefined();
    expect(checkTemplateVariables("clinic.appointment_reminder", "APPOINTMENT_REMINDER", { org: "Al Nour", date: "4 March 2027", time: "10:30" })).toBeNull();
    expect(checkTemplateVariables("clinic.appointment_reminder_whatsapp", "APPOINTMENT_REMINDER", { time: "10:30" })!.code).toBe("TEMPLATE_UNKNOWN");
    expect(checkTemplateVariables("clinic.appointment_reminder", "APPOINTMENT_REMINDER", { time: "10:30" })!.code).toBe("TEMPLATE_VARIABLE_MISSING");
    expect(checkTemplateVariables("clinic.appointment_reminder", "APPOINTMENT_REMINDER", { org: "A", date: "d", time: "t", appointmentId: "appt_1" })!.code).toBe("TEMPLATE_VARIABLE_NOT_ALLOWED");
    expect(checkTemplateVariables("pharmacy.otp", "OTP", { code: "12-34" })!.code).toBe("TEMPLATE_VARIABLE_NOT_ALLOWED");
    expect(checkTemplateVariables("pharmacy.supplier_order", "SUPPLIER_ORDER", { org: "Delta Pharmacy", reference: "PO-1042" })).toBeNull();
  });
});

describe("1.40.0 WEB_PUSH channel (additive): subscriptions in the signed request only, opaque refs in events", () => {
  const sub = { subscriptionRef: "psub_01JF9B0001", endpoint: "https://fcm.googleapis.com/fcm/send/abc123", keys: { p256dh: "B".repeat(87), auth: "A".repeat(22) } };
  const staff = { idempotencyKey: "alert_01JF9B:staff:1", orgId: "org_1", purpose: "STAFF_ALERT", templateKey: "clinic.staff_alert", recipient: { ref: "usr_1", kind: "STAFF", webPush: [sub] }, variables: { org: "Al Nour", count: 3 }, consent: { basis: "TRANSACTIONAL" } };
  it("channel and chains: WEB_PUSH right after PUSH for the push purposes, nowhere else", () => {
    expect(COMMS_CHANNELS).toContain("WEB_PUSH");
    for (const p of COMMS_PURPOSES) {
      const i = (p.chain as readonly string[]).indexOf("WEB_PUSH");
      if (["RESULT_READY", "ORDER_UPDATE", "PRESCRIPTION_UPDATE", "SAFETY_ALERT", "STAFF_ALERT"].includes(p.code)) expect(i, p.code).toBe((p.chain as readonly string[]).indexOf("PUSH") + 1);
      else expect(i, p.code).toBe(-1);
    }
  });
  it("a web-push-only staff request is valid and reachable; bad endpoint, http, raw extra fields and too many subscriptions are refused", () => {
    expect(validateCommunicationRequest(staff, { product: "kiorly-clinic", now: NOW })).toEqual({ valid: true, errors: [] });
    expect(validateCommunicationRequest({ ...staff, channels: ["WEB_PUSH"] }, { product: "kiorly-clinic", now: NOW }).valid).toBe(true);
    const bad = (w: unknown) => validateCommunicationRequest({ ...staff, recipient: { ...staff.recipient, webPush: w } }, { now: NOW }).code;
    expect(bad([{ ...sub, endpoint: "http://insecure.example/x" }])).toBe("VALIDATION_FAILED");
    expect(bad([{ ...sub, keys: { p256dh: "short", auth: "A".repeat(22) } }])).toBe("VALIDATION_FAILED");
    expect(bad([{ ...sub, userAgent: "x" }])).toBe("VALIDATION_FAILED");
    expect(bad(Array.from({ length: 11 }, (_, i) => ({ ...sub, subscriptionRef: `psub_${i}` })))).toBe("VALIDATION_FAILED");
    expect(validateCommunicationRequest({ ...staff, purpose: "OTP", templateKey: "clinic.otp", variables: { code: "123456" }, consent: { basis: "SECURITY" }, channels: ["WEB_PUSH"] }, { now: NOW }).code).toBe("CHANNEL_NOT_ALLOWED");
  });
  it("events: Delivered accepts WEB_PUSH; Failed carries deadSubscriptionRefs but never an endpoint or keys", () => {
    const del = json("events/examples/CommunicationDelivered.example.json");
    expect(validateEvent("CommunicationDelivered", { ...del, data: { ...del.data, channel: "WEB_PUSH" } }).valid).toBe(true);
    const failed = json("events/examples/CommunicationFailed.example.json");
    expect(validateEvent("CommunicationFailed", { ...failed, data: { ...failed.data, lastChannel: "WEB_PUSH", deadSubscriptionRefs: ["psub_01JF9B0001"] } }).valid).toBe(true);
    expect(validateEvent("CommunicationFailed", { ...failed, data: { ...failed.data, endpoint: sub.endpoint } }).valid).toBe(false);
    expect(validateEvent("CommunicationFailed", { ...failed, data: { ...failed.data, deadSubscriptionRefs: [{ endpoint: sub.endpoint }] } }).valid).toBe(false);
  });
  it("flag kiorly.comms_web_push is launch-locked and depends on the ingress flag", () => {
    const f = FLAG_CATALOGUE.find((x) => x.key === "kiorly.comms_web_push")!;
    expect(f.launchLocked).toBe(true);
    expect(f.dependsOn as readonly string[]).toContain("kiorly.comms_ingress");
  });
});

describe("1.44.0 Passport (kiorly-account) as a comms product: sign-in codes only", () => {
  it("kiorly-account may send OTP and ACCOUNT_SECURITY with the account. prefix, nothing else", () => {
    expect(templateKeyFor("kiorly-account", "OTP")).toBe("account.otp");
    expect(templateKeyFor("kiorly-account", "ACCOUNT_SECURITY")).toBe("account.account_security");
    for (const p of COMMS_PURPOSES) if (!["OTP", "ACCOUNT_SECURITY"].includes(p.code)) expect(templateKeyFor("kiorly-account", p.code), p.code).toBeUndefined();
    const otp = { idempotencyKey: "otp_01JF9B0001:send", orgId: "passport", purpose: "OTP", templateKey: "account.otp", recipient: { ref: "otp_01JF9B0001", kind: "PATIENT", phone: "+201001234567" }, variables: { code: "482913" }, consent: { basis: "SECURITY" } };
    expect(validateCommunicationRequest(otp, { product: "kiorly-account", now: NOW })).toEqual({ valid: true, errors: [] });
    expect(validateCommunicationRequest({ ...otp, purpose: "APPOINTMENT_REMINDER", templateKey: "account.appointment_reminder", consent: { basis: "TRANSACTIONAL" } }, { product: "kiorly-account", now: NOW }).code).toBe("PURPOSE_NOT_ALLOWED");
    expect(checkTemplateVariables("account.otp", "OTP", { code: "482913" })).toBeNull();
    const f = FLAG_CATALOGUE.find((x) => x.key === "account.otp_via_hub")!;
    expect(f.launchLocked).toBe(true); expect(f.product).toBe("kiorly-account");
  });
});
