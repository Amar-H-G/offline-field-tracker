import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  filterTodaysVisits,
  loadOfflineMode,
  loadVisits,
  saveOfflineMode,
  saveVisits,
  sortVisitsNewestFirst,
} from '../services/storageService';
import { syncVisitWithRetry } from '../services/syncService';

function createVisitId() {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `visit_${Date.now()}_${randomPart}`;
}

export function computeSyncSummary(visits) {
  let synced = 0;
  let pending = 0;
  let syncing = 0;
  let failed = 0;

  for (const visit of visits) {
    switch (visit.syncStatus) {
      case 'synced':
        synced += 1;
        break;
      case 'pending':
        pending += 1;
        break;
      case 'syncing':
        syncing += 1;
        break;
      case 'failed':
        failed += 1;
        break;
      default:
        break;
    }
  }

  return {
    total: visits.length,
    synced,
    pending,
    syncing,
    failed,
    pendingOrFailed: pending + failed,
  };
}

export function useVisits() {
  const [visits, setVisits] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncingAll, setIsSyncingAll] = useState(false);
  const [isOfflineSimulated, setIsOfflineSimulated] = useState(false);
  const [storageError, setStorageError] = useState(null);

  const visitsRef = useRef([]);
  const offlineRef = useRef(false);
  const inFlightIdsRef = useRef(new Set());
  const persistQueueRef = useRef(Promise.resolve());
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const persistVisitsQueued = useCallback(nextVisits => {
    const sorted = sortVisitsNewestFirst(nextVisits);
    visitsRef.current = sorted;
    if (isMountedRef.current) {
      setVisits(sorted);
    }

    const nextTask = persistQueueRef.current.then(async () => {
      try {
        await saveVisits(sorted);
        if (isMountedRef.current) {
          setStorageError(null);
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Failed to save visits';
        if (isMountedRef.current) {
          setStorageError(message);
        }
        throw error;
      }
    });

    // Keep the queue alive even if one write fails
    persistQueueRef.current = nextTask.catch(() => undefined);
    return nextTask;
  }, []);

  const upsertVisitInMemoryAndDisk = useCallback(
    updated => {
      const current = visitsRef.current;
      const exists = current.some(item => item.id === updated.id);
      const next = exists
        ? current.map(item => (item.id === updated.id ? updated : item))
        : [updated, ...current];
      return persistVisitsQueued(next);
    },
    [persistVisitsQueued],
  );

  const reloadFromStorage = useCallback(async () => {
    if (isMountedRef.current) {
      setIsLoading(true);
    }
    try {
      const [storedVisits, storedOffline] = await Promise.all([
        loadVisits(),
        loadOfflineMode(),
      ]);
      visitsRef.current = storedVisits;
      offlineRef.current = storedOffline;
      if (isMountedRef.current) {
        setVisits(storedVisits);
        setIsOfflineSimulated(storedOffline);
        setStorageError(null);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to load local visits';
      if (isMountedRef.current) {
        setStorageError(message);
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    reloadFromStorage();
  }, [reloadFromStorage]);

  const syncVisitInternal = useCallback(
    async visitId => {
      if (inFlightIdsRef.current.has(visitId)) {
        return;
      }

      const target = visitsRef.current.find(item => item.id === visitId);
      if (!target || target.syncStatus === 'synced') {
        return;
      }

      inFlightIdsRef.current.add(visitId);
      try {
        await syncVisitWithRetry(target, {
          isOfflineSimulated: offlineRef.current,
          onProgress: async progressVisit => {
            await upsertVisitInMemoryAndDisk(progressVisit);
          },
        });
      } finally {
        inFlightIdsRef.current.delete(visitId);
      }
    },
    [upsertVisitInMemoryAndDisk],
  );

  const logVisit = useCallback(
    async input => {
      const now = new Date().toISOString();
      const offlineActive = offlineRef.current;

      const newVisit = {
        id: createVisitId(),
        shopName: input.shopName.trim(),
        outcome: input.outcome,
        note: (input.note ?? '').trim(),
        createdAt: now,
        updatedAt: now,
        syncStatus: 'pending',
        retryCount: 0,
        lastSyncError: offlineActive
          ? 'Offline mode active — saved locally, waiting for signal'
          : null,
      };

      // Offline-first guarantee: wait for durable local storage write first
      await upsertVisitInMemoryAndDisk(newVisit);

      // Attempt background sync if online mode is active
      if (!offlineActive) {
        syncVisitInternal(newVisit.id).catch(() => undefined);
      }

      return newVisit;
    },
    [syncVisitInternal, upsertVisitInMemoryAndDisk],
  );

  const toggleOfflineMode = useCallback(async () => {
    const nextOffline = !offlineRef.current;
    offlineRef.current = nextOffline;
    if (isMountedRef.current) {
      setIsOfflineSimulated(nextOffline);
    }
    try {
      await saveOfflineMode(nextOffline);
    } catch {
      // Non-fatal preference persistence failure
    }
  }, []);

  const syncMatchingVisits = useCallback(
    async statuses => {
      if (isSyncingAll) {
        return;
      }

      const candidates = filterTodaysVisits(visitsRef.current).filter(visit =>
        statuses.has(visit.syncStatus),
      );
      if (candidates.length === 0) {
        return;
      }

      if (isMountedRef.current) {
        setIsSyncingAll(true);
      }

      try {
        for (const visit of candidates) {
          await syncVisitInternal(visit.id);
        }
      } finally {
        if (isMountedRef.current) {
          setIsSyncingAll(false);
        }
      }
    },
    [isSyncingAll, syncVisitInternal],
  );

  const syncNow = useCallback(async () => {
    await syncMatchingVisits(new Set(['pending', 'failed']));
  }, [syncMatchingVisits]);

  const retryFailed = useCallback(async () => {
    await syncMatchingVisits(new Set(['failed']));
  }, [syncMatchingVisits]);

  const retryVisit = useCallback(
    async visitId => {
      await syncVisitInternal(visitId);
    },
    [syncVisitInternal],
  );

  const todaysVisits = useMemo(() => filterTodaysVisits(visits), [visits]);
  const summary = useMemo(
    () => computeSyncSummary(todaysVisits),
    [todaysVisits],
  );

  return {
    visits,
    todaysVisits,
    summary,
    isLoading,
    isSyncingAll,
    isOfflineSimulated,
    storageError,
    logVisit,
    toggleOfflineMode,
    syncNow,
    retryFailed,
    retryVisit,
    reloadFromStorage,
  };
}

const VisitsContext = createContext(null);

export function VisitsProvider({ children }) {
  const value = useVisits();
  return React.createElement(VisitsContext.Provider, { value }, children);
}

export function useVisitsContext() {
  const context = useContext(VisitsContext);
  if (!context) {
    throw new Error('useVisitsContext must be used within a VisitsProvider');
  }
  return context;
}
