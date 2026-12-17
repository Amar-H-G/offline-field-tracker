import { VisitOutcome } from '../types/visit';

export const STORAGE_KEYS = {
  VISITS: '@shop_visit_tracker/visits_v1',
  OFFLINE_MODE: '@shop_visit_tracker/offline_mode_v1',
} as const;

export interface VisitOutcomeOption {
  value: VisitOutcome;
  label: string;
  shortHint: string;
}

export const VISIT_OUTCOMES: readonly VisitOutcomeOption[] = [
  {
    value: 'Order Placed',
    label: 'Order Placed',
    shortHint: 'Shop confirmed a new order',
  },
  {
    value: 'Follow-Up Needed',
    label: 'Follow-Up Needed',
    shortHint: 'Revisit or callback required',
  },
  {
    value: 'Not Interested',
    label: 'Not Interested',
    shortHint: 'No purchase planned right now',
  },
  {
    value: 'Shop Closed',
    label: 'Shop Closed',
    shortHint: 'Shop was closed at visit time',
  },
] as const;

export const SYNC_CONFIG = {
  /** Maximum automatic retries per sync attempt before marking failed */
  MAX_AUTO_RETRIES: 3,
  /** Initial backoff delay in milliseconds */
  BASE_BACKOFF_MS: 400,
  /** Upper bound for exponential backoff delay in milliseconds */
  MAX_BACKOFF_MS: 4000,
  /** Exponential growth factor */
  BACKOFF_MULTIPLIER: 2,
  /** Random jitter ratio (+/- 20%) applied to backoff delays */
  JITTER_RATIO: 0.2,
  /** Simulated stub network latency range */
  STUB_MIN_LATENCY_MS: 250,
  STUB_MAX_LATENCY_MS: 650,
  /** Default probability of a transient 503/timeout failure in online mode */
  DEFAULT_TRANSIENT_FAILURE_RATE: 0.25,
} as const;
