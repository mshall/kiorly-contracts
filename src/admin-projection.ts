/**
 * kc:admin-projection@1 (L1). The only vocabulary an Admin read of another owner may use.
 * Pure: no env, no clock, no I/O. `observedAt` and `ageSeconds` are supplied by the caller.
 *
 * `zero` means the owner answered and the answer was none. A missing owner answer is never `ok` and never `zero`.
 */

export const PROJECTION_STATES = ['ok', 'zero', 'unknown', 'unavailable', 'partial', 'stale', 'unauthorized'] as const;
export type ProjectionState = (typeof PROJECTION_STATES)[number];

export type ProjectionCompleteness = 'complete' | 'partial' | 'unknown';

export interface ProjectionMeta {
  source: string;
  sourceVersion: string;
  observedAt: string;
  ageSeconds: number;
  completeness: ProjectionCompleteness;
  reason?: string;
}

export type Projection<T> = ProjectionMeta & {
  state: ProjectionState;
  value?: T;
};

export class ProjectionError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = 'ProjectionError';
    this.code = code;
  }
}

const isState = (v: unknown): v is ProjectionState => typeof v === 'string' && (PROJECTION_STATES as readonly string[]).includes(v);

function metaOf(meta: ProjectionMeta): ProjectionMeta {
  if (!meta.source || !meta.sourceVersion || !meta.observedAt) throw new ProjectionError('PROJECTION_META', 'source, sourceVersion and observedAt are required');
  if (!Number.isFinite(meta.ageSeconds) || meta.ageSeconds < 0) throw new ProjectionError('PROJECTION_META', 'ageSeconds must be a non-negative number');
  if (meta.completeness !== 'complete' && meta.completeness !== 'partial' && meta.completeness !== 'unknown') {
    throw new ProjectionError('PROJECTION_META', 'completeness must be complete, partial or unknown');
  }
  return meta;
}

/** Owner answered with a value. */
export function projectionOk<T>(value: T, meta: ProjectionMeta): Projection<T> {
  return { ...metaOf(meta), state: 'ok', value };
}

/** Owner answered, and the answer was none. Not a transport failure. */
export function projectionZero<T = never>(meta: ProjectionMeta): Projection<T> {
  return { ...metaOf(meta), state: 'zero' };
}

/**
 * Build a projection from an owner answer.
 * `answered: false` is a missing answer: the state must be `unavailable` or `unknown`.
 * `ok` and `zero` are refused unless the owner answered.
 */
export function projectionFromOwner<T>(input: {
  answered: boolean;
  state: ProjectionState;
  value?: T;
  meta: ProjectionMeta;
}): Projection<T> {
  if (!isState(input.state)) throw new ProjectionError('PROJECTION_STATE', 'unknown projection state');
  if (!input.answered && (input.state === 'ok' || input.state === 'zero')) {
    throw new ProjectionError('PROJECTION_MISSING_ANSWER', 'a missing owner answer cannot be ok or zero');
  }
  if (input.answered && input.state === 'unavailable') {
    throw new ProjectionError('PROJECTION_ANSWERED', 'an owner that answered is not unavailable');
  }
  if (input.state === 'ok' && input.value === undefined) throw new ProjectionError('PROJECTION_VALUE', 'ok requires a value');
  if (input.state === 'zero' && input.value !== undefined) throw new ProjectionError('PROJECTION_VALUE', 'zero carries no value');
  const base = { ...metaOf(input.meta), state: input.state };
  return input.value === undefined ? base : { ...base, value: input.value };
}

/** True only for the closed state set. */
export function isProjectionState(v: unknown): v is ProjectionState {
  return isState(v);
}
