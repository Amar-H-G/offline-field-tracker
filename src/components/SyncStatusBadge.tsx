import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SyncStatus } from '../types/visit';

interface SyncStatusBadgeProps {
  status: SyncStatus;
  retryCount?: number;
}

const STATUS_META: Record<
  SyncStatus,
  { label: string; bg: string; border: string; text: string; dot: string }
> = {
  pending: {
    label: 'Pending',
    bg: '#FEF3C7',
    border: '#F59E0B',
    text: '#92400E',
    dot: '#D97706',
  },
  syncing: {
    label: 'Syncing',
    bg: '#DBEAFE',
    border: '#3B82F6',
    text: '#1E40AF',
    dot: '#2563EB',
  },
  synced: {
    label: 'Synced',
    bg: '#DCFCE7',
    border: '#22C55E',
    text: '#166534',
    dot: '#16A34A',
  },
  failed: {
    label: 'Failed',
    bg: '#FEE2E2',
    border: '#EF4444',
    text: '#991B1B',
    dot: '#DC2626',
  },
};

export function SyncStatusBadge({ status, retryCount = 0 }: SyncStatusBadgeProps) {
  const meta = STATUS_META[status];
  const label =
    status === 'syncing' && retryCount > 0
      ? `${meta.label} (#${retryCount})`
      : meta.label;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: meta.bg, borderColor: meta.border },
      ]}
      accessibilityLabel={`Sync status: ${label}`}>
      <View style={[styles.dot, { backgroundColor: meta.dot }]} />
      <Text style={[styles.label, { color: meta.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    gap: 6,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
