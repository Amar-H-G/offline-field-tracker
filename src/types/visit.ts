export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'failed';

export type VisitOutcome =
  | 'Order Placed'
  | 'Follow-Up Needed'
  | 'Not Interested'
  | 'Shop Closed';

export interface Visit {
  id: string;
  shopName: string;
  outcome: VisitOutcome;
  note: string;
  createdAt: string;
  updatedAt: string;
  syncStatus: SyncStatus;
  retryCount: number;
  lastSyncError: string | null;
}

export interface NewVisitInput {
  shopName: string;
  outcome: VisitOutcome;
  note?: string;
}

export interface SyncSummary {
  total: number;
  synced: number;
  pending: number;
  syncing: number;
  failed: number;
  pendingOrFailed: number;
}

export interface StubSyncResponse {
  serverVisitId: string;
  syncedAt: string;
}
