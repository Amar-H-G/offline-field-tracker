import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../src/constants/visitConfig';
import {
  clearVisits,
  filterTodaysVisits,
  loadOfflineMode,
  loadVisits,
  saveOfflineMode,
  saveVisits,
  upsertVisit,
} from '../src/services/storageService';
import { Visit } from '../src/types/visit';

function createVisit(overrides: Partial<Visit> = {}): Visit {
  return {
    id: 'visit_101',
    shopName: 'Balaji Provision Store',
    outcome: 'Order Placed',
    note: '2 cases delivered',
    createdAt: '2026-12-17T09:15:00.000Z',
    updatedAt: '2026-12-17T09:15:00.000Z',
    syncStatus: 'pending',
    retryCount: 0,
    lastSyncError: null,
    ...overrides,
  };
}

describe('storageService', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('persists and restores visits with all sync metadata across reloads', async () => {
    const first = createVisit({
      id: 'v1',
      shopName: 'Lakshmi Traders',
      createdAt: '2026-12-17T08:00:00.000Z',
      syncStatus: 'synced',
      retryCount: 1,
      lastSyncError: null,
    });
    const second = createVisit({
      id: 'v2',
      shopName: 'Ganesh Mart',
      outcome: 'Follow-Up Needed',
      note: 'Owner busy, revisit at 4 PM',
      createdAt: '2026-12-17T10:30:00.000Z',
      syncStatus: 'failed',
      retryCount: 3,
      lastSyncError: 'Sync endpoint temporarily unavailable (503)',
    });

    await saveVisits([first, second]);

    const restored = await loadVisits();
    expect(restored).toHaveLength(2);
    // Sorted newest-first
    expect(restored[0].id).toBe('v2');
    expect(restored[0].syncStatus).toBe('failed');
    expect(restored[0].retryCount).toBe(3);
    expect(restored[0].lastSyncError).toBe(
      'Sync endpoint temporarily unavailable (503)',
    );
    expect(restored[1].id).toBe('v1');
    expect(restored[1].syncStatus).toBe('synced');
  });

  it('recovers visits left in syncing state after an abrupt app kill by normalizing to pending', async () => {
    const interrupted = createVisit({
      id: 'v_interrupted',
      syncStatus: 'syncing',
      retryCount: 1,
    });

    await saveVisits([interrupted]);
    const restored = await loadVisits();

    expect(restored).toHaveLength(1);
    expect(restored[0].syncStatus).toBe('pending');
    expect(restored[0].retryCount).toBe(1);
  });

  it('upserts new and updated visits without duplicating records', async () => {
    const initial = createVisit({ id: 'v_upsert', syncStatus: 'pending' });
    await upsertVisit(initial);

    const updated = {
      ...initial,
      syncStatus: 'synced' as const,
      updatedAt: '2026-12-17T09:20:00.000Z',
    };
    const result = await upsertVisit(updated);

    expect(result).toHaveLength(1);
    expect(result[0].syncStatus).toBe('synced');
  });

  it('handles corrupted JSON gracefully by returning an empty list', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.VISITS, '{not-valid-json');
      const restored = await loadVisits();
      expect(restored).toEqual([]);
      expect(warnSpy).toHaveBeenCalledTimes(1);
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('clears persisted visits cleanly', async () => {
    await saveVisits([createVisit()]);
    expect(await loadVisits()).toHaveLength(1);

    await clearVisits();
    expect(await loadVisits()).toEqual([]);
  });

  it('persists offline mode simulation flag across reloads', async () => {
    expect(await loadOfflineMode()).toBe(false);

    await saveOfflineMode(true);
    expect(await loadOfflineMode()).toBe(true);

    await saveOfflineMode(false);
    expect(await loadOfflineMode()).toBe(false);
  });

  it('filters visits for the current local calendar day', () => {
    const refDate = new Date(2026, 11, 17, 14, 0, 0); // Dec 17, 2026 local
    const todayMorning = new Date(2026, 11, 17, 9, 30, 0).toISOString();
    const yesterday = new Date(2026, 11, 16, 18, 0, 0).toISOString();

    const visits = [
      createVisit({ id: 'yesterday', createdAt: yesterday }),
      createVisit({ id: 'today', createdAt: todayMorning }),
    ];

    const todays = filterTodaysVisits(visits, refDate);
    expect(todays.map(v => v.id)).toEqual(['today']);
  });
});
