import { SYNC_CONFIG } from '../constants/visitConfig';
import { StubSyncResponse, Visit } from '../types/visit';

export type StubSyncErrorCode =
  | 'OFFLINE_SIMULATED'
  | 'NETWORK_TIMEOUT'
  | 'SERVICE_UNAVAILABLE'
  | 'VALIDATION_ERROR';

export class StubSyncError extends Error {
  readonly code: StubSyncErrorCode;
  readonly retryable: boolean;
  readonly statusCode?: number;

  constructor(
    message: string,
    code: StubSyncErrorCode,
    retryable: boolean,
    statusCode?: number,
  ) {
    super(message);
    this.name = 'StubSyncError';
    this.code = code;
    this.retryable = retryable;
    this.statusCode = statusCode;
  }
}

export interface StubSyncOptions {
  /** When true, immediately simulates no network / offline mode */
  isOfflineSimulated?: boolean;
  /** Override probability (0..1) of transient 503/timeout failures */
  failureRate?: number;
  /** Override simulated latency in ms (useful for deterministic tests) */
  latencyMs?: number;
  /** Injectable RNG for deterministic tests */
  randomFn?: () => number;
}

export interface BackoffConfig {
  baseDelayMs?: number;
  maxDelayMs?: number;
  multiplier?: number;
  jitterRatio?: number;
  randomFn?: () => number;
}

export interface SyncRetryOptions extends StubSyncOptions {
  maxRetries?: number;
  backoff?: BackoffConfig;
  /** Optional hook notified whenever the visit state changes mid-flight */
  onProgress?: (visit: Visit) => void | Promise<void>;
  /** Custom delay function (defaults to setTimeout) for tests */
  delayFn?: (ms: number) => Promise<void>;
}

export function defaultDelay(ms: number): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function calculateBackoffDelayMs(
  retryAttempt: number,
  config: BackoffConfig = {},
): number {
  const {
    baseDelayMs = SYNC_CONFIG.BASE_BACKOFF_MS,
    maxDelayMs = SYNC_CONFIG.MAX_BACKOFF_MS,
    multiplier = SYNC_CONFIG.BACKOFF_MULTIPLIER,
    jitterRatio = SYNC_CONFIG.JITTER_RATIO,
    randomFn = Math.random,
  } = config;

  const safeAttempt = Math.max(0, retryAttempt);
  const exponential = baseDelayMs * Math.pow(multiplier, safeAttempt);
  const capped = Math.min(exponential, maxDelayMs);

  if (jitterRatio <= 0 || capped <= 0) {
    return Math.round(capped);
  }

  // Symmetrical jitter around capped delay: [1 - jitterRatio, 1 + jitterRatio]
  const factor = 1 + (randomFn() * 2 - 1) * jitterRatio;
  return Math.max(0, Math.round(capped * factor));
}

function resolveLatencyMs(options: StubSyncOptions): number {
  if (typeof options.latencyMs === 'number') {
    return Math.max(0, options.latencyMs);
  }
  const random = options.randomFn ?? Math.random;
  const span = SYNC_CONFIG.STUB_MAX_LATENCY_MS - SYNC_CONFIG.STUB_MIN_LATENCY_MS;
  return Math.round(SYNC_CONFIG.STUB_MIN_LATENCY_MS + random() * span);
}

/**
 * Local stub backend simulating network latency, offline state, and transient
 * server/network errors (503 / timeout).
 */
export async function stubSyncVisit(
  visit: Visit,
  options: StubSyncOptions = {},
): Promise<StubSyncResponse> {
  const random = options.randomFn ?? Math.random;
  const latency = resolveLatencyMs(options);

  await defaultDelay(latency);

  if (options.isOfflineSimulated) {
    throw new StubSyncError(
      'No network signal (Offline Mode simulated)',
      'OFFLINE_SIMULATED',
      true,
    );
  }

  if (!visit.shopName || visit.shopName.trim().length === 0) {
    throw new StubSyncError(
      'Shop name is required before syncing',
      'VALIDATION_ERROR',
      false,
      400,
    );
  }

  const failureRate =
    options.failureRate ?? SYNC_CONFIG.DEFAULT_TRANSIENT_FAILURE_RATE;

  if (random() < failureRate) {
    const isTimeout = random() < 0.45;
    if (isTimeout) {
      throw new StubSyncError(
        'Request timed out waiting for sync server',
        'NETWORK_TIMEOUT',
        true,
        504,
      );
    }

    throw new StubSyncError(
      'Sync endpoint temporarily unavailable (503)',
      'SERVICE_UNAVAILABLE',
      true,
      503,
    );
  }

  return {
    serverVisitId: `srv_${visit.id}`,
    syncedAt: new Date().toISOString(),
  };
}

function toSyncError(error: unknown): {
  message: string;
  retryable: boolean;
  code: StubSyncErrorCode | 'UNKNOWN_ERROR';
} {
  if (error instanceof StubSyncError) {
    return {
      message: error.message,
      retryable: error.retryable,
      code: error.code,
    };
  }
  if (error instanceof Error) {
    return {
      message: error.message,
      retryable: true,
      code: 'UNKNOWN_ERROR',
    };
  }
  return {
    message: 'Unexpected sync error',
    retryable: true,
    code: 'UNKNOWN_ERROR',
  };
}

/**
 * Attempts to sync a visit with bounded automatic retries and exponential backoff.
 * Always returns the updated Visit record without throwing so callers can persist
 * the latest metadata (`syncStatus`, `retryCount`, `lastSyncError`, `updatedAt`).
 */
export async function syncVisitWithRetry(
  visit: Visit,
  options: SyncRetryOptions = {},
): Promise<Visit> {
  if (visit.syncStatus === 'synced') {
    return visit;
  }

  const maxRetries = Math.max(
    0,
    options.maxRetries ?? SYNC_CONFIG.MAX_AUTO_RETRIES,
  );
  const delayFn = options.delayFn ?? defaultDelay;

  let currentVisit: Visit = {
    ...visit,
    syncStatus: 'syncing',
    updatedAt: new Date().toISOString(),
  };
  await options.onProgress?.(currentVisit);

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const response = await stubSyncVisit(currentVisit, options);
      const syncedVisit: Visit = {
        ...currentVisit,
        syncStatus: 'synced',
        lastSyncError: null,
        updatedAt: response.syncedAt,
      };
      await options.onProgress?.(syncedVisit);
      return syncedVisit;
    } catch (err) {
      const parsed = toSyncError(err);
      const nextRetryCount = currentVisit.retryCount + 1;
      const isOfflineSimulated = parsed.code === 'OFFLINE_SIMULATED';
      const canAutoRetry =
        parsed.retryable && !isOfflineSimulated && attempt < maxRetries;

      if (!canAutoRetry) {
        const failedVisit: Visit = {
          ...currentVisit,
          syncStatus: 'failed',
          retryCount: nextRetryCount,
          lastSyncError: parsed.message,
          updatedAt: new Date().toISOString(),
        };
        await options.onProgress?.(failedVisit);
        return failedVisit;
      }

      currentVisit = {
        ...currentVisit,
        syncStatus: 'syncing',
        retryCount: nextRetryCount,
        lastSyncError: `${parsed.message} (retrying ${attempt + 1}/${maxRetries})`,
        updatedAt: new Date().toISOString(),
      };
      await options.onProgress?.(currentVisit);

      const backoffMs = calculateBackoffDelayMs(attempt, options.backoff);
      await delayFn(backoffMs);
    }
  }

  return currentVisit;
}
