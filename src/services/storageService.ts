import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/visitConfig';
import { SyncStatus, Visit, VisitOutcome } from '../types/visit';

const VALID_SYNC_STATUSES: ReadonlySet<SyncStatus> = new Set([
  'pending',
  'syncing',
  'synced',
  'failed',
]);

const VALID_OUTCOMES: ReadonlySet<VisitOutcome> = new Set([
  'Order Placed',
  'Follow-Up Needed',
  'Not Interested',
  'Shop Closed',
]);

function normalizeVisit(raw: unknown): Visit | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const record = raw as Record<string, unknown>;
  if (
    typeof record.id !== 'string' ||
    typeof record.shopName !== 'string' ||
    typeof record.createdAt !== 'string'
  ) {
    return null;
  }

  const rawStatus = record.syncStatus as SyncStatus;
  let syncStatus: SyncStatus = VALID_SYNC_STATUSES.has(rawStatus)
    ? rawStatus
    : 'pending';

  // If the app was killed mid-sync, recover safely by returning it to pending
  if (syncStatus === 'syncing') {
    syncStatus = 'pending';
  }

  const rawOutcome = record.outcome as VisitOutcome;
  const outcome: VisitOutcome = VALID_OUTCOMES.has(rawOutcome)
    ? rawOutcome
    : 'Follow-Up Needed';

  return {
    id: record.id,
    shopName: record.shopName,
    outcome,
    note: typeof record.note === 'string' ? record.note : '',
    createdAt: record.createdAt,
    updatedAt:
      typeof record.updatedAt === 'string' ? record.updatedAt : record.createdAt,
    syncStatus,
    retryCount:
      typeof record.retryCount === 'number' && Number.isFinite(record.retryCount)
        ? Math.max(0, Math.floor(record.retryCount))
        : 0,
    lastSyncError:
      typeof record.lastSyncError === 'string' ? record.lastSyncError : null,
  };
}

export function sortVisitsNewestFirst(visits: Visit[]): Visit[] {
  return [...visits].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function isSameLocalDay(
  isoTimestamp: string,
  referenceDate: Date = new Date(),
): boolean {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return false;
  }

  return (
    date.getFullYear() === referenceDate.getFullYear() &&
    date.getMonth() === referenceDate.getMonth() &&
    date.getDate() === referenceDate.getDate()
  );
}

export function filterTodaysVisits(
  visits: Visit[],
  referenceDate: Date = new Date(),
): Visit[] {
  return sortVisitsNewestFirst(
    visits.filter(visit => isSameLocalDay(visit.createdAt, referenceDate)),
  );
}

export async function loadVisits(): Promise<Visit[]> {
  try {
    const serialized = await AsyncStorage.getItem(STORAGE_KEYS.VISITS);
    if (!serialized) {
      return [];
    }

    const parsed: unknown = JSON.parse(serialized);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const normalized = parsed
      .map(normalizeVisit)
      .filter((item): item is Visit => item !== null);

    return sortVisitsNewestFirst(normalized);
  } catch (error) {
    console.warn('[storageService] Failed to load visits:', error);
    return [];
  }
}

export async function saveVisits(visits: Visit[]): Promise<void> {
  const sorted = sortVisitsNewestFirst(visits);
  await AsyncStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify(sorted));
}

export async function upsertVisit(visit: Visit): Promise<Visit[]> {
  const existing = await loadVisits();
  const next = existing.filter(item => item.id !== visit.id);
  next.push(visit);
  const sorted = sortVisitsNewestFirst(next);
  await saveVisits(sorted);
  return sorted;
}

export async function clearVisits(): Promise<void> {
  await AsyncStorage.removeItem(STORAGE_KEYS.VISITS);
}

export async function loadOfflineMode(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_MODE);
    return raw === 'true';
  } catch {
    return false;
  }
}

export async function saveOfflineMode(isOffline: boolean): Promise<void> {
  await AsyncStorage.setItem(
    STORAGE_KEYS.OFFLINE_MODE,
    isOffline ? 'true' : 'false',
  );
}
