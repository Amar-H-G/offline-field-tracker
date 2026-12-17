import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Visit, VisitOutcome } from '../types/visit';
import { SyncStatusBadge } from './SyncStatusBadge';

interface VisitCardProps {
  visit: Visit;
  onRetry: (visitId: string) => void;
}

const OUTCOME_COLORS: Record<VisitOutcome, { bg: string; text: string }> = {
  'Order Placed': { bg: '#ECFDF5', text: '#047857' },
  'Follow-Up Needed': { bg: '#EFF6FF', text: '#1D4ED8' },
  'Not Interested': { bg: '#F1F5F9', text: '#475569' },
  'Shop Closed': { bg: '#FFF7ED', text: '#C2410C' },
};

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '--:--';
  }
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function VisitCard({ visit, onRetry }: VisitCardProps) {
  const outcomeStyle = OUTCOME_COLORS[visit.outcome];
  const isSyncing = visit.syncStatus === 'syncing';
  const canManualSync =
    visit.syncStatus === 'failed' || visit.syncStatus === 'pending';

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={styles.titleBlock}>
          <Text style={styles.shopName} numberOfLines={2}>
            {visit.shopName}
          </Text>
          <Text style={styles.timestamp}>
            Logged at {formatTime(visit.createdAt)}
          </Text>
        </View>
        <SyncStatusBadge
          status={visit.syncStatus}
          retryCount={visit.retryCount}
        />
      </View>

      <View style={styles.metaRow}>
        <View
          style={[styles.outcomeChip, { backgroundColor: outcomeStyle.bg }]}>
          <Text style={[styles.outcomeText, { color: outcomeStyle.text }]}>
            {visit.outcome}
          </Text>
        </View>

        {visit.retryCount > 0 && (
          <Text style={styles.retryMeta}>
            Attempts: {visit.retryCount}
          </Text>
        )}
      </View>

      {visit.note.length > 0 && <Text style={styles.note}>{visit.note}</Text>}

      {visit.lastSyncError && visit.syncStatus !== 'synced' && (
        <View
          style={[
            styles.errorBox,
            visit.syncStatus === 'failed'
              ? styles.errorBoxFailed
              : styles.errorBoxInfo,
          ]}>
          <Text
            style={[
              styles.errorText,
              visit.syncStatus === 'failed'
                ? styles.errorTextFailed
                : styles.errorTextInfo,
            ]}>
            {visit.lastSyncError}
          </Text>
        </View>
      )}

      {(canManualSync || isSyncing) && (
        <View style={styles.footerRow}>
          {isSyncing ? (
            <View style={styles.syncingIndicator}>
              <ActivityIndicator size="small" color="#2563EB" />
              <Text style={styles.syncingText}>Uploading visit...</Text>
            </View>
          ) : (
            <Pressable
              onPress={() => onRetry(visit.id)}
              style={({ pressed }) => [
                styles.retryButton,
                pressed && styles.retryButtonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Retry sync for ${visit.shopName}`}>
              <Text style={styles.retryButtonText}>
                {visit.syncStatus === 'failed' ? 'Retry Sync' : 'Sync Item'}
              </Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  titleBlock: {
    flex: 1,
  },
  shopName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  timestamp: {
    marginTop: 2,
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  outcomeChip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  outcomeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  retryMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  note: {
    fontSize: 14,
    lineHeight: 20,
    color: '#334155',
  },
  errorBox: {
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
  },
  errorBoxFailed: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  errorBoxInfo: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  errorText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  errorTextFailed: {
    color: '#991B1B',
  },
  errorTextInfo: {
    color: '#92400E',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingTop: 2,
  },
  syncingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  syncingText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1D4ED8',
  },
  retryButton: {
    backgroundColor: '#0F172A',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    minHeight: 36,
    justifyContent: 'center',
  },
  retryButtonPressed: {
    opacity: 0.8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
