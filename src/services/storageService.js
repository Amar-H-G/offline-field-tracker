import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../constants/visitConfig';

const VALID_SYNC_STATUSES = new Set([
  'pending',
  'syncing',
  'synced',
  'failed',
]);

const VALID_OUTCOMES = new Set([
  'Order Placed',
  'Follow-Up Needed',
  'Not Interested',
  'Shop Closed',
]);

function normalizeVisit(raw) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  if (
    typeof raw.id !== 'string' ||
    typeof raw.shopName !== 'string' ||
    typeof raw.createdAt !== 'string'
  ) {
    return null;
  }

  let syncStatus = VALID_SYNC_STATUSES.has(raw.syncStatus)
    ? raw.syncStatus
    : 'pending';

  // If the app was killed mid-sync, recover safely by returning it to pending
  if (syncStatus === 'syncing') {
    syncStatus = 'pending';
  }

  const outcome = VALID_OUTCOMES.has(raw.outcome)
    ? raw.outcome
    : 'Follow-Up Needed';

  return {
    id: raw.id,
    shopName: raw.shopName,
    outcome,
    note: typeof raw.note === 'string' ? raw.note : '',
    createdAt: raw.createdAt,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : raw.createdAt,
    syncStatus,
    retryCount:
      typeof raw.retryCount === 'number' && Number.isFinite(raw.retryCount)
        ? Math.max(0, Math.floor(raw.retryCount))
        : 0,
    lastSyncError:
      typeof raw.lastSyncError === 'string' ? raw.lastSyncError : null,
  };
}

export function sortVisitsNewestFirst(visits) {
  return [...visits].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function isSameLocalDay(isoTimestamp, referenceDate = new Date()) {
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

export function filterTodaysVisits(visits, referenceDate = new Date()) {
  return sortVisitsNewestFirst(
    visits.filter(visit => isSameLocalDay(visit.createdAt, referenceDate)),
  );
}

export async function loadVisits() {
  try {
    const serialized = await AsyncStorage.getItem(STORAGE_KEYS.VISITS);
    if (!serialized) {
      return [];
    }

    const parsed = JSON.parse(serialized);
    if (!Array.isArray(parsed)) {
      return [];
    }

    const normalized = parsed
      .map(normalizeVisit)
      .filter(item => item !== null);

    return sortVisitsNewestFirst(normalized);
  } catch (error) {
    console.warn('[storageService] Failed to load visits:', error);
    return [];
  }
}

export async function saveVisits(visits) {
  const sorted = sortVisitsNewestFirst(visits);
  await AsyncStorage.setItem(STORAGE_KEYS.VISITS, JSON.stringify(sorted));
}

export async function upsertVisit(visit) {
  const existing = await loadVisits();
  const next = existing.filter(item => item.id !== visit.id);
  next.push(visit);
  const sorted = sortVisitsNewestFirst(next);
  await saveVisits(sorted);
  return sorted;
}

export async function clearVisits() {
  await AsyncStorage.removeItem(STORAGE_KEYS.VISITS);
}

export async function loadOfflineMode() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.OFFLINE_MODE);
    return raw === 'true';
  } catch {
    return false;
  }
}

export async function saveOfflineMode(isOffline) {
  await AsyncStorage.setItem(
    STORAGE_KEYS.OFFLINE_MODE,
    isOffline ? 'true' : 'false',
  );
}
