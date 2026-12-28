import { describe, expect, it } from "vitest";
import { FLAG_CATALOGUE, FLAG_KEYS, FLAGS, SAFETY_NEVER_FLAGS } from "../src/index.js";
import { readJson } from "./helpers.js";

const cat = readJson("flags/catalogue.json");
const safety = readJson("flags/safety-never-flags.json");

const REV23_KEYS = [
  "clinic.profession.physiotherapy", "clinic.home_visits", "clinic.home_route_view", "clinic.home_dispatch",
  "nurse.edition", "nurse.individual_tenants", "nurse.care_plans", "nurse.mar", "nurse.private_duty_shifts", "nurse.family_updates",
  "nurse.individual_kiorly_listing", "kiorly.home_visits", "kiorly.category.physiotherapy", "kiorly.category.nursing", "kiorly.visit_tracking",
];

describe("flag catalogue (KX-08 §09)", () => {
  it("json files and generated TS constants agree", () => {
    expect(cat.flags.map((f: any) => f.key)).toEqual(FLAG_CATALOGUE.map((f) => f.key));
    expect(safety.items.map((i: any) => i.id)).toEqual(SAFETY_NEVER_FLAGS.map((i) => i.id));
    expect(Object.values(FLAGS)).toEqual([...FLAG_KEYS]);
  });

  it("has unique keys and well-formed entries", () => {
    const keys = cat.flags.map((f: any) => f.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const f of cat.flags) {
      expect(f.key).toMatch(/^[a-z0-9_.<>]+$/);
      expect(f.scopes.length).toBeGreaterThan(0);
      for (const s of f.scopes) expect(["global", "market", "org"]).toContain(s);
      expect(["Module", "Commercial", "Integration", "AI", "Launch-locked"]).toContain(f.class);
      expect(f.whenOff.length).toBeGreaterThan(5);
      expect(f.launchLocked).toBe(f.class === "Launch-locked" || f.class === "AI"); // 1.70.1: an AI-class flag is always launch-locked (founder rule: AI OFF by default)
      if (f.launchLocked) expect(f.gate, f.key).toBeTruthy();
      else expect(f.gate, f.key).toBeNull();
    }
  });

  it("covers every key in KX-08 §09", () => {
    const expected = [
      "clinic.kiorly_listing", "clinic.commission_settlement", "clinic.kiorly_pay_deposits", "whatsapp_reminders", "clinic.whatsapp_inbound",
      "instapay", "fawry", "card_payments", "ai_assistant", "clinic.ai_scribe", "clinic.whatsapp_ai_receptionist", "clinic.no_show_risk",
      "clinic.waitlist_autofill", "clinic.record_share_patient_app", "clinic.eprescription_handoff", "clinic.lab_order_handoff", "clinic.payers_tpa",
      "clinic.specialty_templates.<code>", "clinic.referral_rewards", "clinic.field_rep_onboarding", "kiorly.marketplace", "kiorly.pay_deposits",
      "kiorly.reviews", "kiorly.family_accounts", "kiorly.record_vault", "kiorly.whatsapp_booking", "kiorly.sponsored_listings",
      "kiorly.pharmacy_orders", "kiorly.lab_bookings", "kiorly.telemedicine", "kiorly.ai_navigation", "account.passkeys", "account.provider_sso",
      "pharmacy.module", "pharmacy.kiorly_orders", "pharmacy.forecasting", "pharmacy.insurer_claims", "lab.module", "lab.analyzer_interfaces",
      "lab.home_collection", "lab.kiorly_bookings", "market.<country>.live",
      // Rev 2.3 (KX-08 §10): 15 keys
      ...REV23_KEYS,
      // 1.10.0 growth engine (ARCH section 16)
      "growth.provider_links", "growth.attribution", "growth.ssr_public_pages", "growth.seo_landing_pages", "growth.widgets", "growth.deep_links",
      "growth.analytics_visitor", "growth.marketing_messaging", "growth.campaigns", "growth.patient_referral", "growth.rewards", "kiorly.whatsapp_ai_assistant",
      "growth.experiments", "growth.integrations.<kind>",
      // 1.12.0 growth Phase 2 (additive)
      "growth.campaign_approval_required", "growth.provider_marketing_v2", "growth.assistant_real_model", "growth.lifecycle_journeys", "growth.referral_fraud_enforce",
      ...["googleads", "searchconsole", "ga4", "playconsole", "appstoreconnect", "metaads", "tiktok", "whatsappcloud", "fcmapns", "crux"].map((k) => `growth.integrations.${k}`),
      // 1.12.0 Rev 2.6: patient credit, goodwill, sponsored promotions, provider credit v2
      "growth.patient_credit", "growth.refund_as_credit", "growth.family_credit", "growth.support_goodwill", "growth.sponsored_promotions", "growth.corporate", "growth.loyalty", "clinic.provider_credit_v2", "clinic.usage_bundles",
      // 1.13.0 consolidated
      "growth.attribution_models", "growth.cohorts_ltv", "growth.fraud_scoring", "growth.automation_journeys", "growth.ai_recommendations", "growth.seo_automation", "growth.market_onboarding", "clinic.sponsored_promotions", "clinic.pay_collections",
      // 1.20.0 Kiorly Dental
      "dental.enabled", "dental.marketplace", "dental.imaging", "dental.lab_work_orders", "dental.staff_app", "dental.messaging", "dental.erx_handoff", "dental.patient_app", "dental.ai",
      // 1.21.0 patient identity programme
      "patients.identity_match", "patients.self_registration", "patients.voice_draft", "patients.id_ocr_draft", "patients.kiosk", "patients.whatsapp_onboarding", "patients.offline_drafts", "patients.onboarding_analytics", "kiorly.health_passport",
      // 1.28.0 single communication layer (ADR-101), launch-locked
      "kiorly.comms_ingress", "kiorly.comms_web_push", "account.otp_via_hub", "kiorly.lab_identity_events", "clinic.comms_via_hub", "pharmacy.comms_via_hub", "lab.comms_via_hub", "radiology.comms_via_hub", "dental.comms_via_hub", "radiology.partner_api",
      // 1.37.0 (G-P1-07)
      "lab.identity_events",
      // 1.41.0 (real analyzer integration)
      "lab.device_gateway",
      // 1.38.0 (G-P1-07)
      "pharmacy.identity_events",
      // 1.43.0 (supplier order link)
      "pharmacy.supplier_order_link",
      // 1.45.0
      "lab.supplier_order_link",
      "lab.kiorly_pay",
      "radiology.kiorly_pay",
      "dental.kiorly_pay",
      "pharmacy.kiorly_pay",
      "clinic.kiorly_pay_gateway", "clinic.session_plans",
      // 1.56.0 vertical world-class programme (wave 0): one flag per gap row and vertical
      "dental.online_booking", "radiology.online_booking", "nurse.online_booking", "clinic.physio_online_booking", "dental.waitlist", "radiology.waitlist", "clinic.physio_waitlist", "dental.digital_forms", "radiology.digital_forms", "pharmacy.digital_forms", "nurse.digital_forms", "clinic.physio_digital_forms", "clinic.digital_forms", "dental.instalments", "nurse.instalments", "clinic.physio_instalments", "dental.insurance_claims", "radiology.insurance_claims", "clinic.physio_insurance", "dental.followup_reminders", "pharmacy.followup_reminders", "radiology.followup_reminders", "clinic.physio_followup_reminders", "dental.feedback", "radiology.feedback", "pharmacy.feedback", "nurse.feedback", "clinic.physio_feedback", "clinic.feedback", "dental.analytics", "radiology.analytics", "pharmacy.analytics", "nurse.analytics", "clinic.physio_analytics", "dental.inventory", "radiology.inventory", "nurse.inventory", "clinic.physio_inventory", "dental.equipment", "radiology.equipment", "clinic.physio_equipment", "dental.credential_alerts", "radiology.credential_alerts", "pharmacy.credential_alerts", "nurse.credential_alerts", "clinic.physio_credential_alerts", "clinic.credential_alerts", "clinic.field_offline", "dental.telehealth", "nurse.telehealth", "clinic.physio_telehealth", "kiorly.patient_plan_acceptance", "dental.data_requests", "radiology.data_requests", "pharmacy.data_requests", "nurse.data_requests", "clinic.physio_data_requests", "clinic.data_requests", "dental.referrer_portal", "radiology.referrer_portal", "clinic.physio_referrer_portal", "dental.dictation", "radiology.dictation", "nurse.dictation", "clinic.physio_dictation", "dental.self_checkin", "radiology.self_checkin", "clinic.physio_self_checkin", "nurse.route_planning", "pharmacy.route_planning", "dental.provider_splits", "dental.rx_templates", "radiology.structured_reporting", "radiology.dose_tracking", "radiology.protocolling", "radiology.outside_import", "radiology.prep_instructions", "radiology.screening_programme", "pharmacy.serial_scan", "pharmacy.delivery", "pharmacy.med_sync", "pharmacy.refill_requests", "pharmacy.clinical_services", "radiology.edge_gateway", "radiology.teleradiology", "pharmacy.storefront", "nurse.assessments", "nurse.wound_care", "nurse.visit_verification", "nurse.family_portal", "nurse.shift_offers", "nurse.procedure_checklists", "clinic.physio_outcomes", "clinic.physio_hep_app", "clinic.group_sessions",
      // 1.58.0 wave 2 (N04): products verify a Kiorly family grant
      "kiorly.vertical_grant_verify",
      // 1.59.0 wave 2: Kiorly consumes the six vertical events
      "kiorly.vertical_events",
      // 1.62.0 FC-WC: S06 for general clinics
      "clinic.insurance_claims",
      // 1.63.0: the shared Kiorly survey page
      "kiorly.survey_page",
      // 1.64.0: vertical-event emission per product (launch-locked)
      "dental.vertical_events", "radiology.vertical_events", "pharmacy.vertical_events", "clinic.vertical_events",
      // 1.66.0: the private patient reliability record (founder 4 Dec 2026)
      "kiorly.patient_reliability", "kiorly.valued_patient_badge", "kiorly.reliability_deposit_rule",
      // 1.67.0: the patient feedback engine and its optional AI moderation adapter (OFF)
      "kiorly.patient_feedback", "kiorly.review_ai_moderation",
      // 1.71.0: founder-approved Clinic modifications (CM03, CM04, CM06, CM07, CM10), default OFF
      "clinic.branch_hours_v2", "clinic.patient_profile_v2", "clinic.insurance_v2", "clinic.invoice_lifecycle", "clinic.accountant_export",
      // 1.72.0: provider onboarding fences (verification N-1, N-3)
      "kiorly.onboarding_document_intelligence", "kiorly.onboarding_whatsapp",
      // 1.73.0: Clinic CM08, CM09 and the ON-04 provider-policy gate (OB-22)
      "clinic.credential_expiry_v2", "clinic.data_retention_v2", "clinic.onboarding_provider_policy",
      // 1.74.0: Clinic onboarding engine, credential events (OB-24), org import receiver (OB-25)
      "clinic.onboarding_engine", "clinic.credential_events", "clinic.org_import_receiver", "lab.credential_register", "lab.credential_events",
      // 1.76.0: Pharmacy credential events (OB-26)
      "pharmacy.credential_events",
      // 1.77.0: applicant portal (OB-14) and AI consultant (OB-35)
      "kiorly.provider_applicant_portal", "kiorly.onboarding_ai_consultant",
      // 1.79.0: consent-based patient marketplace acquisition (ADR-110)
      "patients.marketplace_acquisition", "kiorly.patient_acquisition_activation",
      // 1.81.0: E34 insurance programme scaffolds
      "kiorly.patient_insurance", "kiorly.insurance_control_center",
      // 1.82.0: Surgical Care & Medical Travel
      "kiorly.surgical_care", "kiorly.surgical_travel",
      // 1.85.0: V5.1 workforce (draft/recommend only)
      "nurse.replacement_suggestions", "nurse.payroll_draft",
      "clinic.continuity_events", "lab.continuity_events", "pharmacy.rx_clarification", "clinic.rx_clarification",
      // 1.88.1: independent Migration Hub (ADR-211) — platform flags + Clinic façade alias
      "clinic.migration_hub_v1", "clinic.free_forever_v1",
      "migration.hub.enabled", "migration.router.enabled",
      "migration.execution.browser_files",
      "migration.execution.cloud_browser", "migration.execution.windows_agent",
      // 1.91.0 four-language programme (KIORLY_I18N_FR_ES): French and Spanish rollout switches, default OFF
      "platform.i18n_fr", "platform.i18n_es",
      // 1.91.1: Clinic keys the Clinic already enforces, catalogued so super-admin /flags lists them
      "clinic.enterprise_org", "clinic.passport_portal_v1", "clinic.passport_identity_v1",
      // 2.4.0: flag keys of one new module product (see test/flags-aesthetics-2.4.test.ts)
      "aesthetics.enabled", "aesthetics.capture_guidance", "aesthetics.simulation_illustrative", "aesthetics.procedure.rhinoplasty", "aesthetics.procedure.chin_augmentation",
      "aesthetics.premium_models", "aesthetics.consent_media", "aesthetics.preview.live_face_canvas", "aesthetics.preview.render_assets", "aesthetics.preview.report",
      "aesthetics.preview.browser_compute", "aesthetics.outcome_prediction",
      // 2.7.0: KUXF kill switch (see test/flags-kuxf-deep-links.test.ts)
      "kuxf.deep_links",
      // 2.6.0: KUXF kill switch (see test/flags-kuxf-2.6.test.ts)
      "kuxf.network_adaptation",
      // 2.8.0: KUXF kill switch (see test/flags-kuxf-signature.test.ts)
      "kuxf.signature",
      // 2.9.0: KUXF kill switch
      "kuxf.barcode",
      // 2.12.0: KUXF kill switch (see test/flags-kuxf-printing.test.ts)
      "kuxf.printing",
      // 2.11.0: KUXF kill switch (see test/flags-kuxf-biometrics.test.ts)
      "kuxf.biometrics",
      // 2.10.0: KUXF kill switch
      "kuxf.search",
      // 2.13.0: KUXF kill switch
      "kuxf.offline",
      // 2.14.0: KUXF kill switch
      "kuxf.sync",
      // 2.15.0: KUXF kill switch
      "kuxf.secure_sharing",
      // 2.16.0: KUXF kill switches
      "kuxf.accessibility",
      "kuxf.adaptive_layout",
      // 2.17.0: KUXF kill switches
      "kuxf.wallet",
      "kuxf.nfc",
      // 2.18.0: KUXF kill switch
      "kuxf.media_optimization",
      // 2.19.0: KUXF kill switch
      "kuxf.smart_forms",
      // 2.20.0: KUXF kill switch
      "kuxf.device_capabilities",
      // 2.22: KUXF kill switch
      "kuxf.notification_actions",
      // 2.26: KUXF kill switch
      "kuxf.queue",
      // 2.23.0: KUXF-WALLET-SIGN-1 per-provider kill switches
      "kuxf.wallet_apple",
      "kuxf.wallet_google",
      "kuxf.wallet_huawei",
      // 2.24.0: Accounting Period Engine (D-FIN-PERIOD-CLOSE-1)
      "accounting.period_engine_v1", "accounting.period_guard_shadow", "accounting.period_guard_enforce", "accounting.reopen_workflow_v1",
      // 2.27.0: Kiorly Pay refund recovery and payout holds (U10)
      "pay.recovery_v1", "pay.recovery_funding", "pay.recovery_offsets", "pay.holds_v1", "pay.holds_autoplace", "pay.holds_release", "pay.provider_balance_views_v1",
      // 2.28.0: KUXF kill switches
      "kuxf.widgets", "kuxf.medical_devices", "kuxf.health_data", "kuxf.wearables",
      // 2.25.0: D-AR Provider Market Availability
      "provider.market_availability_policy",
      // 2.30.0: Q-440 G3 direct provider-site booking API (W104), launch-locked (see test/clinic-direct-site-api-2.30.test.ts)
      "clinic.direct_site_api_v1",

    ];
    expect(cat.flags.map((f: any) => f.key).sort()).toEqual(expected.sort());
  });

  it("every dependsOn refers to a catalogue key", () => {
    const keys = new Set(cat.flags.map((f: any) => f.key));
    for (const f of cat.flags) for (const d of f.dependsOn) expect(keys.has(d), `${f.key} -> ${d}`).toBe(true);
  });

  it("dependency graph is acyclic", () => {
    const byKey = new Map<string, string[]>(cat.flags.map((f: any) => [f.key, f.dependsOn]));
    const visit = (k: string, stack: string[]) => {
      expect(stack.includes(k), `cycle ${[...stack, k].join(" -> ")}`).toBe(false);
      for (const d of byKey.get(k) ?? []) visit(d, [...stack, k]);
    };
    for (const k of byKey.keys()) visit(k, []);
  });

  it("launch-locked set matches KX-08 §09", () => {
    const locked = cat.flags.filter((f: any) => f.launchLocked).map((f: any) => f.key).sort();
    expect(locked).toEqual([
      "clinic.home_visits", "clinic.specialty_templates.<code>", "clinic.whatsapp_ai_receptionist", "kiorly.ai_navigation",
      "kiorly.category.physiotherapy", "kiorly.home_visits", "kiorly.lab_bookings", "kiorly.pharmacy_orders", "kiorly.telemedicine",
      "market.<country>.live", "nurse.care_plans", "nurse.individual_kiorly_listing", "nurse.mar",
      // 1.10.0 growth engine: counsel-gated
      "growth.analytics_visitor", "growth.marketing_messaging", "growth.patient_referral", "growth.rewards", "kiorly.whatsapp_ai_assistant",
      // 1.12.0: the real assistant model needs the safety-review gate (ADR-024)
      "growth.assistant_real_model",
      // 1.12.0 Rev 2.6: counsel-gated credit and promotion flags
      "growth.patient_credit", "growth.refund_as_credit", "growth.family_credit", "growth.support_goodwill", "growth.sponsored_promotions", "growth.corporate", "growth.loyalty",
      // 1.13.0
      "growth.ai_recommendations",
      // 1.28.0 single communication layer (ADR-101)
      "kiorly.comms_ingress", "kiorly.comms_web_push", "account.otp_via_hub", "kiorly.lab_identity_events", "clinic.comms_via_hub", "pharmacy.comms_via_hub", "lab.comms_via_hub", "radiology.comms_via_hub", "dental.comms_via_hub", "radiology.partner_api",
      // 1.37.0 (G-P1-07)
      "lab.identity_events",
      // 1.41.0 (real analyzer integration)
      "lab.device_gateway",
      // 1.38.0 (G-P1-07)
      "pharmacy.identity_events",
      // 1.43.0 (supplier order link)
      "pharmacy.supplier_order_link",
      // 1.45.0
      "lab.supplier_order_link",
      "kiorly.patient_reliability", "kiorly.valued_patient_badge", "kiorly.reliability_deposit_rule", // 1.66.0 counsel review GREL1
      "lab.kiorly_pay",
      "radiology.kiorly_pay",
      "dental.kiorly_pay",
      "pharmacy.kiorly_pay",
      "clinic.kiorly_pay_gateway", "clinic.session_plans",
      // 1.13.2 (Kiorly Pay screens, funds-flow sign-off)
      // 1.74.0
      "clinic.onboarding_engine", "clinic.credential_events", "clinic.org_import_receiver", "lab.credential_register", "lab.credential_events",
      // 1.76.0: Pharmacy credential events (OB-26)
      "pharmacy.credential_events",
      // 1.77.0
      "kiorly.provider_applicant_portal", "kiorly.onboarding_ai_consultant",
      // 1.73.0
      "clinic.credential_expiry_v2", "clinic.data_retention_v2", "clinic.onboarding_provider_policy",
      // 1.72.0: provider onboarding fences
      "kiorly.onboarding_document_intelligence", "kiorly.onboarding_whatsapp",
      // 1.71.0: Clinic modifications CM03/04/06/07/10, OFF until the founder enables them
      "clinic.branch_hours_v2", "clinic.patient_profile_v2", "clinic.insurance_v2", "clinic.invoice_lifecycle", "clinic.accountant_export",
      // 1.70.1: every AI-class flag is launch-locked OFF (founder rule: clinical AI OFF; verification report 4 Dec 2026)
      "ai_assistant", "clinic.ai_scribe", "clinic.no_show_risk", "pharmacy.forecasting", "patients.voice_draft", "patients.id_ocr_draft", "kiorly.review_ai_moderation",
      "clinic.pay_collections",
      // 2.4.0: stays OFF until its gate is recorded
      "aesthetics.outcome_prediction",
      // 1.20.0 Kiorly Dental
      "dental.enabled", "dental.marketplace", "dental.imaging", "dental.messaging", "dental.erx_handoff", "dental.patient_app", "dental.ai",
      // 1.56.0 wave 0: human gates, clinical AI, integration validation, and the general-clinic side of clinic-affecting rows (founder list)
      "dental.dictation", "radiology.dictation", "nurse.dictation", "clinic.physio_dictation", "radiology.edge_gateway", "radiology.teleradiology", "pharmacy.storefront",
      // 1.64.0: vertical-event emission (gate VE-WC)
      "dental.vertical_events", "radiology.vertical_events", "pharmacy.vertical_events", "clinic.vertical_events",
      // 1.79.0: consent-based patient marketplace acquisition (ADR-110)
      "patients.marketplace_acquisition", "kiorly.patient_acquisition_activation",
      // 1.81.0: E34 insurance programme scaffolds
      "kiorly.patient_insurance", "kiorly.insurance_control_center",
      // 1.82.0: Surgical Care & Medical Travel
      "kiorly.surgical_care", "kiorly.surgical_travel",
      // 1.85.0: V5.1 workforce (draft/recommend only)
      "nurse.replacement_suggestions", "nurse.payroll_draft",
      "clinic.continuity_events", "lab.continuity_events", "pharmacy.rx_clarification", "clinic.rx_clarification",
      // 1.88.1: Migration Hub platform + Clinic façade (launch-locked until Hub activation)
      "clinic.free_forever_v1",
      "migration.hub.enabled", "migration.router.enabled",
      "migration.execution.cloud_browser", "migration.execution.windows_agent",
      // 1.91.0: four-language programme rollout switches (default OFF, founder-gated per environment)
      "platform.i18n_fr", "platform.i18n_es",
      // 1.91.1: Clinic keys the Clinic already enforces, catalogued so super-admin /flags lists them
      "clinic.enterprise_org", "clinic.passport_portal_v1", "clinic.passport_identity_v1",
      // 2.30.0: Q-440 G3, gate W104-DSITE only
      "clinic.direct_site_api_v1",
    ].sort());
  });
});

describe("Rev 2.3 flags: classes, scopes, dependencies and launch gates (KX-08 §10, KX-23 §09, KX-05 §11)", () => {
  const by = (k: string) => cat.flags.find((f: any) => f.key === k);
  const rows: Array<[string, string, string[], string[], string[]]> = [
    // key, class, scopes, dependsOn, gateIds
    ["clinic.profession.physiotherapy", "Module", ["global", "market"], [], []],
    ["clinic.home_visits", "Launch-locked", ["global", "market", "org"], [], ["GHV1", "GHV2"]],
    ["clinic.home_route_view", "Module", ["global", "market", "org"], ["clinic.home_visits"], []],
    ["clinic.home_dispatch", "Module", ["global", "market", "org"], ["clinic.home_visits"], []],
    ["nurse.edition", "Module", ["global", "market"], [], []],
    ["nurse.individual_tenants", "Commercial", ["global", "market"], ["nurse.edition"], []],
    ["nurse.care_plans", "Launch-locked", ["global", "market", "org"], [], ["GKN1"]],
    ["nurse.mar", "Launch-locked", ["global", "market", "org"], [], ["GKN1"]],
    ["nurse.private_duty_shifts", "Module", ["global", "market", "org"], ["nurse.edition"], []],
    ["nurse.family_updates", "Integration", ["global", "market", "org"], ["whatsapp_reminders"], []],
    ["nurse.individual_kiorly_listing", "Launch-locked", ["global", "market"], ["kiorly.home_visits"], ["GKN2"]],
    ["kiorly.home_visits", "Launch-locked", ["global", "market"], ["clinic.home_visits"], ["GHV1", "GHV2"]],
    ["kiorly.category.physiotherapy", "Launch-locked", ["global", "market"], [], ["GPR1"]],
    ["kiorly.category.nursing", "Module", ["global", "market"], ["kiorly.home_visits", "nurse.edition"], []],
    ["kiorly.visit_tracking", "Module", ["global", "market"], ["kiorly.home_visits"], []],
  ];
  it.each(rows)("%s", (key, cls, scopes, deps, gates) => {
    const f = by(key);
    expect(f, key).toBeTruthy();
    expect(f.class).toBe(cls);
    expect(f.scopes).toEqual(scopes);
    expect(f.dependsOn).toEqual(deps);
    expect(f.gateIds ?? []).toEqual(gates);
    for (const g of gates) expect(f.gate).toContain(g);
  });
  it("nurse.* flags are Nurse-edition scoped; physio template gate GPR2 is on the specialty pattern key", () => {
    for (const f of cat.flags.filter((x: any) => x.key.startsWith("nurse."))) expect(f.edition, f.key).toBe("NURSE");
    expect(by("clinic.specialty_templates.<code>").gateIds).toEqual(["NH010", "GPR2"]);
    expect(REV23_KEYS).toHaveLength(15);
  });
  it("gates GHV1/GHV2/GPR1/GPR2/GKN1/GKN2 are all referenced by the catalogue", () => {
    const ids = new Set(cat.flags.flatMap((f: any) => f.gateIds ?? []));
    for (const g of ["GHV1", "GHV2", "GPR1", "GPR2", "GKN1", "GKN2"]) expect(ids.has(g), g).toBe(true);
  });
  it("home-visit safety controls are not flags (ADR-025 / KX-05 §08)", () => {
    const keys = cat.flags.map((f: any) => f.key.toLowerCase());
    for (const t of ["safety_timer", "sos", "unsafe_abort", "address_mask", "scope_of_practice", "mar_allergy"]) expect(keys.some((k: string) => k.includes(t)), t).toBe(false);
  });
});

describe("ADR-025: safety controls are never flags", () => {
  it("lists the 12 fixed controls from KX-08 §09 plus the 4 added in Rev 2.3", () => {
    expect(safety.adr).toBe("ADR-025");
    expect(safety.items).toHaveLength(21); // 16 + 5 added in 1.12.0 (assistant emergency short-circuit, PHI guard, marketing consent check, k-anonymity floor, assertAdSafe)
    expect(safety.items.slice(12, 16).map((i: any) => i.id)).toEqual(["scope_of_practice_enforcement", "profession_verification", "home_visit_safety", "mar_safety_checks"]);
    expect(safety.items.slice(16).map((i: any) => i.id)).toEqual(["assistant_emergency_short_circuit", "assistant_phi_guard", "marketing_consent_check", "k_anonymity_floor", "ad_safety_assertion"]);
  });

  it("no catalogue key (or whenOff text claiming to disable a safety control) matches a safety control", () => {
    for (const f of cat.flags) {
      const key = f.key.toLowerCase();
      for (const s of safety.items) {
        expect(key, `${f.key} must not equal safety id ${s.id}`).not.toBe(s.id);
        for (const token of s.forbiddenKeyTokens) expect(key.includes(token), `${f.key} contains safety token "${token}" (${s.id})`).toBe(false);
      }
    }
  });

  it("safety ids and catalogue keys are disjoint", () => {
    const keys = new Set(cat.flags.map((f: any) => f.key));
    for (const s of safety.items) expect(keys.has(s.id)).toBe(false);
  });
});
