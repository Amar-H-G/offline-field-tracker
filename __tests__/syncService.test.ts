import {
  calculateBackoffDelayMs,
  StubSyncError,
  stubSyncVisit,
  syncVisitWithRetry,
} from '../src/services/syncService';
import { Visit } from '../src/types/visit';

function makeVisit(overrides: Partial<Visit> = {}): Visit {
  const now = '2026-12-17T08:00:00.000Z';
  return {
    id: 'visit_1',
    shopName: 'Annapurna General Store',
    outcome: 'Order Placed',
    note: 'Ordered 10 packs',
    createdAt: now,
    updatedAt: now,
    syncStatus: 'pending',
    retryCount: 0,
    lastSyncError: null,
    ...overrides,
  };
}

describe('syncService', () => {
  describe('stubSyncVisit', () => {
    it('succeeds when online and failureRate is 0', async () => {
      const visit = makeVisit();
      const result = await stubSyncVisit(visit, {
        isOfflineSimulated: false,
        failureRate: 0,
        latencyMs: 0,
      });

      expect(result.serverVisitId).toBe('srv_visit_1');
      expect(typeof result.syncedAt).toBe('string');
    });

    it('throws OFFLINE_SIMULATED when offline mode is enabled', async () => {
      const visit = makeVisit();

      await expect(
        stubSyncVisit(visit, {
          isOfflineSimulated: true,
          latencyMs: 0,
        }),
      ).rejects.toMatchObject({
        name: 'StubSyncError',
        code: 'OFFLINE_SIMULATED',
        retryable: true,
      });
    });

    it('simulates transient 503 or timeout errors when failureRate is 1', async () => {
      const visit = makeVisit();

      await expect(
        stubSyncVisit(visit, {
          isOfflineSimulated: false,
          failureRate: 1,
          latencyMs: 0,
          randomFn: () => 0.8,
        }),
      ).rejects.toBeInstanceOf(StubSyncError);

      await expect(
        stubSyncVisit(visit, {
          isOfflineSimulated: false,
          failureRate: 1,
          latencyMs: 0,
          randomFn: () => 0.1,
        }),
      ).rejects.toMatchObject({
        code: 'NETWORK_TIMEOUT',
        retryable: true,
        statusCode: 504,
      });
    });

    it('rejects empty shopName with non-retryable validation error', async () => {
      const visit = makeVisit({ shopName: '   ' });

      await expect(
        stubSyncVisit(visit, {
          isOfflineSimulated: false,
          failureRate: 0,
          latencyMs: 0,
        }),
      ).rejects.toMatchObject({
        code: 'VALIDATION_ERROR',
        retryable: false,
        statusCode: 400,
      });
    });
  });

  describe('calculateBackoffDelayMs', () => {
    it('scales exponentially and caps at maxDelayMs', () => {
      const config = {
        baseDelayMs: 400,
        maxDelayMs: 1200,
        multiplier: 2,
        jitterRatio: 0,
      };

      expect(calculateBackoffDelayMs(0, config)).toBe(400);
      expect(calculateBackoffDelayMs(1, config)).toBe(800);
      expect(calculateBackoffDelayMs(2, config)).toBe(1200);
      expect(calculateBackoffDelayMs(5, config)).toBe(1200);
    });
  });

  describe('syncVisitWithRetry', () => {
    it('transitions to synced immediately when stub succeeds', async () => {
      const visit = makeVisit();
      const statuses: string[] = [];

      const result = await syncVisitWithRetry(visit, {
        isOfflineSimulated: false,
        failureRate: 0,
        latencyMs: 0,
        delayFn: async () => undefined,
        onProgress: updated => {
          statuses.push(updated.syncStatus);
        },
      });

      expect(result.syncStatus).toBe('synced');
      expect(result.retryCount).toBe(0);
      expect(result.lastSyncError).toBeNull();
      expect(statuses).toEqual(['syncing', 'synced']);
    });

    it('retries transient failures with backoff and succeeds before maxRetries cap', async () => {
      const visit = makeVisit();
      // 1st attempt fails (random 0.1 < 0.5), 2nd fails (random 0.2 < 0.5), 3rd succeeds (0.9 >= 0.5)
      const rolls = [0.1, 0.1, 0.2, 0.2, 0.9];
      let index = 0;
      const recordedDelays: number[] = [];

      const result = await syncVisitWithRetry(visit, {
        isOfflineSimulated: false,
        failureRate: 0.5,
        latencyMs: 0,
        maxRetries: 3,
        randomFn: () => rolls[index++] ?? 0.9,
        backoff: {
          baseDelayMs: 200,
          maxDelayMs: 1000,
          multiplier: 2,
          jitterRatio: 0,
        },
        delayFn: async ms => {
          recordedDelays.push(ms);
        },
      });

      expect(result.syncStatus).toBe('synced');
      expect(result.retryCount).toBe(2);
      expect(result.lastSyncError).toBeNull();
      expect(recordedDelays).toEqual([200, 400]);
    });

    it('marks visit as failed once bounded retries are exhausted', async () => {
      const visit = makeVisit();
      const recordedDelays: number[] = [];

      const result = await syncVisitWithRetry(visit, {
        isOfflineSimulated: false,
        failureRate: 1,
        latencyMs: 0,
        maxRetries: 2,
        randomFn: () => 0.8,
        backoff: {
          baseDelayMs: 100,
          maxDelayMs: 500,
          multiplier: 2,
          jitterRatio: 0,
        },
        delayFn: async ms => {
          recordedDelays.push(ms);
        },
      });

      expect(result.syncStatus).toBe('failed');
      expect(result.retryCount).toBe(3); // initial + 2 retries
      expect(result.lastSyncError).toContain('503');
      expect(recordedDelays).toEqual([100, 200]);
    });

    it('fails fast without auto-retry loop when offline mode is simulated and recovers on manual retry', async () => {
      const visit = makeVisit();
      const recordedDelays: number[] = [];

      const failedResult = await syncVisitWithRetry(visit, {
        isOfflineSimulated: true,
        latencyMs: 0,
        maxRetries: 3,
        delayFn: async ms => {
          recordedDelays.push(ms);
        },
      });

      expect(failedResult.syncStatus).toBe('failed');
      expect(failedResult.retryCount).toBe(1);
      expect(failedResult.lastSyncError).toContain('Offline Mode');
      expect(recordedDelays).toEqual([]);

      // Simulate signal restored and user manually tapping Retry
      const retriedResult = await syncVisitWithRetry(failedResult, {
        isOfflineSimulated: false,
        failureRate: 0,
        latencyMs: 0,
        delayFn: async () => undefined,
      });

      expect(retriedResult.syncStatus).toBe('synced');
      expect(retriedResult.retryCount).toBe(1);
      expect(retriedResult.lastSyncError).toBeNull();
    });
  });
});
