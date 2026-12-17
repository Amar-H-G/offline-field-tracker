import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SyncSummary } from '../types/visit';

interface SummaryHeaderProps {
  summary: SyncSummary;
}

export function SummaryHeader({ summary }: SummaryHeaderProps) {
  return (
    <View style={styles.row} accessibilityRole="summary">
      <View style={[styles.card, styles.totalCard]}>
        <Text style={styles.value}>{summary.total}</Text>
        <Text style={styles.label}>Total</Text>
      </View>

      <View style={[styles.card, styles.syncedCard]}>
        <Text style={[styles.value, styles.syncedText]}>{summary.synced}</Text>
        <Text style={[styles.label, styles.syncedLabel]}>Synced</Text>
      </View>

      <View style={[styles.card, styles.pendingCard]}>
        <Text style={[styles.value, styles.pendingText]}>
          {summary.pendingOrFailed}
        </Text>
        <Text style={[styles.label, styles.pendingLabel]}>
          Pending / Failed
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  card: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: 'center',
  },
  totalCard: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
  },
  syncedCard: {
    backgroundColor: '#F0FDF4',
    borderColor: '#BBF7D0',
  },
  pendingCard: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  value: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
  },
  syncedText: {
    color: '#15803D',
  },
  pendingText: {
    color: '#B45309',
  },
  label: {
    marginTop: 2,
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    textAlign: 'center',
  },
  syncedLabel: {
    color: '#166534',
  },
  pendingLabel: {
    color: '#92400E',
  },
});
