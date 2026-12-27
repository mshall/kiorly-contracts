/**
 * kc:admin-route-registry@1 (SM-02). Pure route-coverage assertion and the emergency-gate catalogue.
 * No env read, no clock, no I/O. `emergencyGateDenial` stays with the control-plane owner because it reads env.
 * Source of the catalogue and the coverage rule: backend-components `src/ops/admin-operation-inventory.ts`
 * and `src/ops/control-center-emergency-gates.ts` at BC origin/main. This module does not evaluate a gate.
 */

export const ADMIN_OP_REPOSITORY = 'mshall/kiorly-marketplace' as const;

export const REQUIRED_CC_DOMAINS = [
  'providers', 'orgs', 'facilities', 'branches', 'workforce', 'patient_admin', 'bookings', 'orders',
  'subscriptions', 'entitlements', 'finance', 'support', 'compliance', 'cs', 'marketing', 'cms',
  'reporting', 'exports', 'search', 'audit', 'approvals', 'jit', 'configuration', 'identity_provider_management',
] as const;

export type CcAdminDomain = (typeof REQUIRED_CC_DOMAINS)[number] | 'unclassified' | 'shell' | 'growth' | 'onboarding' | 'other_ops';

export type EnforcementStatus =
  | 'workspace_class' | 'roles_guard' | 'finance_scope' | 'assignment_tuple' | 'shared_policy'
  | 'emergency_gate' | 'step_up' | 'maker_checker' | 'clinical_deny' | 'redact_allowlist' | 'masked'
  | 'market_allowlist' | 'resource_scope_tuples' | 'none_read' | 'public' | 'UNMAPPED_DENY';

export type RequirementLevel = 'required' | 'hint_review' | 'not_required';

export type AdminOperationRecord = {
  repository: typeof ADMIN_OP_REPOSITORY;
  domain: CcAdminDomain;
  controller: string | null;
  handler: string | null;
  method: string;
  route: string;
  resource: string;
  requiredPermission: string;
  scopeDimensions: readonly string[];
  authorizationEnforcement: EnforcementStatus;
  queryEnforcement: EnforcementStatus;
  mutationEnforcement: EnforcementStatus;
  sensitiveFieldPolicy: EnforcementStatus;
  mfaRequirement: RequirementLevel;
  approvalRequirement: RequirementLevel;
  auditRequirement: { required: boolean; level: string };
  tests: readonly string[];
  emergencyGate: { capability: string; category: string } | null;
  class?: string;
  openapiPath?: string;
  operationId?: string | null;
};

export const SEC02_RESIDUAL_GAPS: ReadonlyArray<{
  domain: (typeof REQUIRED_CC_DOMAINS)[number];
  reason: string;
  denyPolicy: string;
}> = [
  {
    domain: 'subscriptions',
    reason: 'Marketplace inventory maps plan/price proposals (admin/kiorly-plans); Kiorly SaaS subscription billing SoR remains product-local — do not invent a second subscription admin API here.',
    denyPolicy: 'Unknown subscription-admin prefixes fail closed via admin-route-classification (null → FORBIDDEN_WORKSPACE).',
  },
  {
    domain: 'entitlements',
    reason: 'Feature entitlements are flag/gate console (SHARED); per-tenant commercial entitlements stay in product SoRs.',
    denyPolicy: 'New entitlement writers must classify SHARED/GLOBAL with an explicit policy string — fail closed (never inherit PUBLIC).',
  },
  {
    domain: 'branches',
    reason: 'Identity registry exposes identity/branches; Control Center branch ABAC columns are not yet on every ticket/provider model (SEC-01 follow-up).',
    denyPolicy: 'Restricted branch seats deny when the resource model cannot carry branch (assertNoSilentRestrictionDrop / tupleEnforceable) — never silently drop the restriction.',
  },
];

/** Every required domain is covered by a route or an explicit residual gap. A gap without reason or denyPolicy is reported. */
export function assertDomainCoverage(ops: readonly Pick<AdminOperationRecord, 'domain'>[]): string[] {
  const present = new Set(ops.map((o) => o.domain));
  const gapped = new Set(SEC02_RESIDUAL_GAPS.map((g) => g.domain));
  const missing: string[] = [];
  for (const d of REQUIRED_CC_DOMAINS) {
    if (!present.has(d) && !gapped.has(d)) missing.push(`domain ${d}: no routes and no residual gap (deny)`);
  }
  for (const g of SEC02_RESIDUAL_GAPS) {
    if (!g.denyPolicy || !g.reason) missing.push(`residual gap ${g.domain}: missing reason/denyPolicy`);
  }
  return missing;
}

export type EmergencyCapability = 'adminWrites' | 'elevation' | 'financialMutations';

export type EmergencyGateCategory =
  | 'role_change'
  | 'jit_elevation'
  | 'break_glass'
  | 'migration_apply'
  | 'pricing_publication'
  | 'commission_publication'
  | 'refund_execution'
  | 'settlement_initiation'
  | 'financial_adjustment'
  | 'commercial_writer'
  | 'suspension'
  | 'sensitive_export'
  | 'bulk_operation'
  | 'cc_admin_write';

export type EmergencyGate = {
  /** Nest route key: `METHOD controller/handler` with `:params` (same shape as `routeKeyOf`). */
  route: string;
  capability: EmergencyCapability;
  category: EmergencyGateCategory;
  /** Service entry also asserts the capability (defence in depth for non-HTTP callers). */
  serviceAssert?: true;
};

const g = (route: string, capability: EmergencyCapability, category: EmergencyGateCategory, serviceAssert?: true): EmergencyGate =>
  serviceAssert ? { route, capability, category, serviceAssert } : { route, capability, category };

export const CONTROL_CENTER_EMERGENCY_GATES: readonly EmergencyGate[] = [
  // ── elevation: new privilege grants (ending access stays up) ──
  g('POST admin/internal/staff', 'elevation', 'role_change'),
  g('POST admin/internal/staff/:id/reassign', 'elevation', 'role_change'),
  g('POST admin/internal/control-center/jit', 'elevation', 'break_glass', true),
  g('POST admin/internal/control-center/jit/requests', 'elevation', 'jit_elevation', true),
  g('POST admin/internal/control-center/jit/:id/approve', 'elevation', 'jit_elevation', true),
  g('POST admin/internal/control-center/jit/:id/activate', 'elevation', 'jit_elevation', true),
  // FINAL-013: MAPR-gated durable structured seat materialisation (service also asserts elevation)
  g('POST admin/internal/control-center/seat-assignments/apply', 'elevation', 'migration_apply', true),

  // ── financialMutations: money publication / movement / adjustment (not Gate D; simulate stays up) ──
  g('POST admin/internal/control-center/commercial/apply', 'financialMutations', 'commercial_writer', true),
  g('POST admin/kiorly-plans/proposals/:id/approve', 'financialMutations', 'pricing_publication', true),
  g('POST admin/kiorly-plans/proposals/:id/reject', 'financialMutations', 'pricing_publication', true),
  g('POST admin/internal/control-center/commercial-management/proposals/:id/approve', 'financialMutations', 'pricing_publication', true),
  g('POST admin/internal/control-center/commercial-management/proposals/:id/reject', 'financialMutations', 'pricing_publication', true),
  g('POST admin/internal/control-center/commercial-management/offers/:id/approve', 'financialMutations', 'pricing_publication', true),
  g('POST admin/internal/control-center/commercial-management/offers/:id/pause', 'financialMutations', 'pricing_publication', true),
  g('POST admin/commissions/config/:id/decide', 'financialMutations', 'commission_publication'),
  g('POST admin/commissions/policy/versions/:id/decide', 'financialMutations', 'commission_publication'),
  g('POST admin/commissions/rates/:id/decide', 'financialMutations', 'commission_publication'),
  g('POST admin/commissions/marketplace/:id/decide', 'financialMutations', 'commission_publication'),
  g('POST admin/payments/refund', 'financialMutations', 'refund_execution'),
  g('POST admin/payments/:paymentId/review/refund', 'financialMutations', 'refund_execution'),
  g('POST admin/payments/refunds/:refundId/retry', 'financialMutations', 'refund_execution'),
  g('POST admin/payments/:paymentId/review/release', 'financialMutations', 'settlement_initiation'),
  g('POST admin/payouts/run', 'financialMutations', 'settlement_initiation'),
  g('POST admin/payments/payouts/:id/approve', 'financialMutations', 'settlement_initiation'),
  g('POST admin/payments/payouts/batches', 'financialMutations', 'settlement_initiation'),
  g('POST admin/commissions/runs/trigger', 'financialMutations', 'settlement_initiation'),
  g('POST admin/commissions/runs/:id/retry', 'financialMutations', 'settlement_initiation'),
  g('POST revenue-assurance/fees/:id/adjustments/approve', 'financialMutations', 'financial_adjustment'),
  g('POST admin/payments/disputes/:id/liability', 'financialMutations', 'financial_adjustment'),
  g('POST admin/growth/rewards/manual-issue', 'financialMutations', 'financial_adjustment'),
  g('POST admin/growth/rewards/approvals/:id/decide', 'financialMutations', 'financial_adjustment'),
  g('POST admin/growth/credit/goodwill', 'financialMutations', 'financial_adjustment'),

  // ── adminWrites: CC admin writers, suspensions, migration apply, sensitive exports, bulk ops ──
  g('POST admin/internal/control-center/support-tickets', 'adminWrites', 'cc_admin_write', true),
  g('PATCH admin/internal/control-center/support-tickets/:id', 'adminWrites', 'cc_admin_write', true),
  g('POST identity/records/:type/:id/status', 'adminWrites', 'suspension'),
  g('POST admin/onboarding/partners/:id/pause', 'adminWrites', 'suspension'),
  g('POST admin/onboarding/partners/:id/resume', 'adminWrites', 'suspension'),
  g('POST identity/migration/proposals/:id/approve', 'adminWrites', 'migration_apply'),
  g('POST admin/empi/migration/apply', 'adminWrites', 'migration_apply'),
  g('POST admin/empi/migration/:runId/rollback', 'adminWrites', 'migration_apply'),
  // IDP-05 / IDP-07 / FINAL-GAP-09: provider lifecycle + synthetic migration mutations (no boolean toggle; maker-checker + step-up)
  g('POST admin/internal/control-center/identity-providers/lifecycle/transition', 'adminWrites', 'migration_apply', true),
  g('POST admin/internal/control-center/identity-providers/migration/cohorts/synthetic', 'adminWrites', 'migration_apply', true),
  g('POST admin/internal/control-center/identity-providers/migration/jobs', 'adminWrites', 'migration_apply', true),
  g('POST admin/internal/control-center/identity-providers/migration/jobs/:id/preview', 'adminWrites', 'migration_apply', true),
  g('POST admin/internal/control-center/identity-providers/migration/jobs/:id/execute', 'adminWrites', 'migration_apply', true),
  g('POST admin/internal/control-center/identity-providers/migration/jobs/:id/resume', 'adminWrites', 'migration_apply', true),
  g('POST admin/internal/control-center/identity-providers/migration/jobs/:id/retry', 'adminWrites', 'migration_apply', true),
  g('POST admin/internal/control-center/identity-providers/migration/jobs/:id/reconcile', 'adminWrites', 'migration_apply', true),
  g('POST admin/internal/control-center/identity-providers/migration/jobs/:id/rollback', 'adminWrites', 'migration_apply', true),
  g('GET admin/internal/control-center/identity-providers/migration/jobs/:id/evidence', 'adminWrites', 'sensitive_export'),
  g('GET admin/leads/export.csv', 'adminWrites', 'sensitive_export'),
  g('GET admin/leads/exports/download', 'adminWrites', 'sensitive_export'),
  g('GET admin/commissions/export/:view', 'adminWrites', 'sensitive_export'),
  g('GET admin/commissions/settlement-statement/:orgRef/export', 'adminWrites', 'sensitive_export'),
  g('GET admin/payments/reconciliation/:runId/mismatches.csv', 'adminWrites', 'sensitive_export'),
  g('POST admin/internal/control-center/reporting/exports', 'adminWrites', 'sensitive_export'),
  g('GET admin/internal/control-center/reporting/exports/:id/download', 'adminWrites', 'sensitive_export'),
  g('POST admin/internal/control-center/reporting/saved', 'adminWrites', 'cc_admin_write'),
  g('POST admin/internal/control-center/reporting/schedules', 'adminWrites', 'cc_admin_write'),
  g('POST admin/onboarding/imports/:id/commit', 'adminWrites', 'bulk_operation'),
  g('POST admin/onboarding/imports/:id/rollback', 'adminWrites', 'bulk_operation'),
  g('POST admin/onboarding/imports/:id/purge-staging', 'adminWrites', 'bulk_operation'),
  g('POST admin/onboarding/imports/:id/tasks/resolve-many', 'adminWrites', 'bulk_operation'),
  g('POST admin/leads/test/remove', 'adminWrites', 'bulk_operation'),
  g('POST identity/governance/proposals/:id/approve', 'adminWrites', 'bulk_operation'),
  // WS4 enterprise ops (CLOSE-028..036) — service also asserts capability per governed-action catalogue
  g('POST admin/internal/control-center/enterprise-ops/governed-actions', 'adminWrites', 'cc_admin_write', true),
  g('POST admin/internal/control-center/enterprise-ops/governed-actions/:id/approve', 'adminWrites', 'cc_admin_write', true),
  g('POST admin/internal/control-center/enterprise-ops/governed-actions/:id/retry', 'adminWrites', 'cc_admin_write', true),
  g('POST admin/internal/control-center/enterprise-ops/support/tickets/:id/route', 'adminWrites', 'cc_admin_write', true),
  g('POST admin/internal/control-center/enterprise-ops/support/tickets/:id/escalate', 'adminWrites', 'cc_admin_write', true),
  g('POST admin/internal/control-center/enterprise-ops/trust-safety/cases', 'adminWrites', 'suspension', true),
  g('POST admin/internal/control-center/enterprise-ops/compliance/items', 'adminWrites', 'cc_admin_write', true),
  g('POST admin/internal/control-center/enterprise-ops/compliance/sync-signals', 'adminWrites', 'cc_admin_write', true),
  g('POST admin/internal/control-center/enterprise-ops/incidents', 'adminWrites', 'cc_admin_write', true),
  g('POST admin/internal/control-center/enterprise-ops/access/custom-roles', 'elevation', 'role_change', true),
  g('POST admin/internal/control-center/enterprise-ops/access/custom-roles/:id/submit', 'elevation', 'role_change', true),
  g('POST admin/internal/control-center/enterprise-ops/access/delegations', 'elevation', 'role_change', true),
];

/**
 * High-risk routes deliberately NOT frozen by the finer switches, with the reason.
 * Docs/CONTROL_CENTER.md renders the same list; a unit test keeps both in sync.
 */
export const CONTROL_CENTER_EMERGENCY_UNGATED: readonly { route: string; reason: string }[] = [
  { route: 'POST admin/internal/control-center/jit/:id/reject', reason: 'ends a pending elevation' },
  { route: 'POST admin/internal/control-center/jit/:id/cancel', reason: 'ends a pending elevation' },
  { route: 'POST admin/internal/control-center/jit/:id/revoke', reason: 'ends an open elevation' },
  { route: 'POST admin/internal/staff/:id/offboard', reason: 'ends access (session + JIT revoke)' },
  { route: 'POST admin/internal/control-center/commercial-simulate', reason: 'SIMULATED only, no write' },
  { route: 'POST admin/payments/control-plane/kill-switches', reason: 'Pay emergency stop; its own two-person lift' },
  { route: 'POST admin/payments/control-plane/proposals/:versionId/approve', reason: 'Pay control plane maker-checker; not CC-governed' },
  { route: 'PUT admin/payments/settings/:psp', reason: 'PSP enable/disable is an outage lever; Pay control plane owns it' },
  { route: 'POST admin/payments/:paymentId/void', reason: 'releases an authorisation hold' },
  { route: 'POST admin/payments/:paymentId/capture', reason: 'not yet CC-governed (manual capture mode only)' },
  { route: 'POST admin/payments/matching/:id/confirm', reason: 'reconciliation of facts already at the bank' },
  { route: 'POST admin/payments/settlement/import', reason: 'reconciliation import of vendor files' },
  { route: 'POST admin/payments/payouts/:id/confirm', reason: 'records the bank outcome of a submitted payout' },
  { route: 'POST admin/growth/rewards/lots/:id/reverse', reason: 'reduces exposure (fraud reversal)' },
  { route: 'POST admin/provider-adapters/:family/flip', reason: 'own PROVIDERS_FLIP_ENABLED gate; prod only to simulated' },
  { route: 'POST admin/onboarding/partners/:id/go-live', reason: 'not yet CC-governed (two-person approve upstream)' },
  { route: 'POST admin/reliability/conduct/:id/decide', reason: 'patient Trust & Safety, not an admin-governance write' },
  { route: 'POST admin/empi/masters/:kupid/suspend', reason: 'patient identity safety action; not a provider/org suspension' },
  { route: 'PUT admin/flags/:key/values', reason: 'legacy admin freeze is a founder decision (Scenario J); flag OFF is itself a kill switch' },
];

const norm = (s: string): string => s.split('/').filter(Boolean).join('/');

function splitRouteKey(routeKey: string): { method: string; path: string } {
  const m = /^(\S+)\s+(.*)$/.exec(routeKey.trim());
  return m ? { method: m[1].toUpperCase(), path: norm(m[2]) } : { method: '', path: norm(routeKey) };
}

const BY_KEY = new Map(CONTROL_CENTER_EMERGENCY_GATES.map((x) => [x.route, x]));

const MATCHERS = CONTROL_CENTER_EMERGENCY_GATES.map((x) => {
  const { method, path } = splitRouteKey(x.route);
  const re = new RegExp(`^${path.split('/').map((seg) => (seg.startsWith(':') ? '[^/]+' : seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('/')}$`);
  return { gate: x, method, re, literalSegments: path.split('/').filter((s) => !s.startsWith(':')).length };
}).sort((a, b) => b.literalSegments - a.literalSegments);

/** Gate for a Nest route key (`POST admin/payments/refund`, with `:params`). */
export function emergencyGateForRouteKey(routeKey: string | undefined): EmergencyGate | null {
  if (!routeKey) return null;
  const { method, path } = splitRouteKey(routeKey);
  return BY_KEY.get(`${method} ${path}`) ?? null;
}

/**
 * Gate for a concrete request path (`admin/payments/refunds/rf_1/retry`). An `api/v1/` prefix is ignored.
 * Prefers the most literal template so `admin/payments/refund` never matches `:paymentId/...`.
 */
export function emergencyGateForRequest(method: string | undefined, routePath: string | undefined): EmergencyGate | null {
  const m = (method ?? '').toUpperCase();
  const p = norm((routePath ?? '').split('?')[0]).replace(/^api\/v1\//, '');
  if (!m || !p) return null;
  return MATCHERS.find((x) => x.method === m && x.re.test(p))?.gate ?? null;
}

export function emergencyGatesFor(capability: EmergencyCapability): readonly EmergencyGate[] {
  return CONTROL_CENTER_EMERGENCY_GATES.filter((x) => x.capability === capability);
}
