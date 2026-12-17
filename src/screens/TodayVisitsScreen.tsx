import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SummaryHeader } from '../components/SummaryHeader';
import { VisitCard } from '../components/VisitCard';
import { useVisitsContext } from '../hooks/useVisits';
import { RootStackParamList } from '../navigation/AppNavigator';
import { Visit } from '../types/visit';

type Props = NativeStackScreenProps<RootStackParamList, 'TodayVisits'>;

export function TodayVisitsScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const {
    todaysVisits,
    summary,
    isLoading,
    isSyncingAll,
    isOfflineSimulated,
    storageError,
    toggleOfflineMode,
    syncNow,
    retryFailed,
    retryVisit,
    reloadFromStorage,
  } = useVisitsContext();

  const renderVisitItem = useCallback(
    ({ item }: { item: Visit }) => (
      <VisitCard visit={item} onRetry={retryVisit} />
    ),
    [retryVisit],
  );

  const keyExtractor = useCallback((item: Visit) => item.id, []);

  const canSyncNow = summary.pendingOrFailed > 0 && !isSyncingAll;
  const canRetryFailed = summary.failed > 0 && !isSyncingAll;

  const listHeader = (
    <View style={styles.headerContent}>
      <View
        style={[
          styles.networkBanner,
          isOfflineSimulated
            ? styles.networkBannerOffline
            : styles.networkBannerOnline,
        ]}>
        <View style={styles.networkTextBlock}>
          <View style={styles.networkTitleRow}>
            <View
              style={[
                styles.signalDot,
                isOfflineSimulated
                  ? styles.signalDotOffline
                  : styles.signalDotOnline,
              ]}
            />
            <Text style={styles.networkTitle}>
              {isOfflineSimulated
                ? 'Offline Mode (Simulated)'
                : 'Online Mode (Normal)'}
            </Text>
          </View>
          <Text style={styles.networkSubtitle}>
            {isOfflineSimulated
              ? 'No signal simulated. Visits persist locally and wait for sync.'
              : 'Stub server active with realistic latency & transient 503 retries.'}
          </Text>
        </View>
        <Switch
          value={isOfflineSimulated}
          onValueChange={toggleOfflineMode}
          trackColor={{ false: '#86EFAC', true: '#FCA5A5' }}
          thumbColor={isOfflineSimulated ? '#DC2626' : '#16A34A'}
          accessibilityLabel="Simulate offline network failure mode"
        />
      </View>

      {storageError && (
        <View style={styles.storageErrorBanner}>
          <Text style={styles.storageErrorText}>
            Local storage warning: {storageError}
          </Text>
        </View>
      )}

      <SummaryHeader summary={summary} />

      <View style={styles.actionRow}>
        <Pressable
          onPress={syncNow}
          disabled={!canSyncNow}
          style={({ pressed }) => [
            styles.actionButton,
            styles.syncNowButton,
            !canSyncNow && styles.buttonDisabled,
            pressed && canSyncNow && styles.buttonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Sync all pending and failed visits now">
          {isSyncingAll ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.syncNowText}>
              Sync Now ({summary.pendingOrFailed})
            </Text>
          )}
        </Pressable>

        <Pressable
          onPress={retryFailed}
          disabled={!canRetryFailed}
          style={({ pressed }) => [
            styles.actionButton,
            styles.retryFailedButton,
            !canRetryFailed && styles.secondaryButtonDisabled,
            pressed && canRetryFailed && styles.buttonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Retry only failed visits">
          <Text
            style={[
              styles.retryFailedText,
              !canRetryFailed && styles.secondaryTextDisabled,
            ]}>
            Retry Failed ({summary.failed})
          </Text>
        </Pressable>
      </View>

      <Text style={styles.sectionTitle}>
        Today&apos;s Log ({todaysVisits.length})
      </Text>
    </View>
  );

  const emptyState = isLoading ? (
    <View style={styles.emptyBox}>
      <ActivityIndicator size="large" color="#0F172A" />
      <Text style={styles.emptyTitle}>Loading saved visits...</Text>
    </View>
  ) : (
    <View style={styles.emptyBox}>
      <Text style={styles.emptyTitle}>No shop visits logged today</Text>
      <Text style={styles.emptyBody}>
        Works completely offline. Tap &ldquo;Log New Visit&rdquo; below to
        record your first shop visit — it saves locally right away.
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={todaysVisits}
        keyExtractor={keyExtractor}
        renderItem={renderVisitItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={emptyState}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: 96 + insets.bottom },
        ]}
        ItemSeparatorComponent={ListSeparator}
        refreshControl={
          <RefreshControl refreshing={isLoading} onRefresh={reloadFromStorage} />
        }
      />

      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(14, insets.bottom + 8) },
        ]}>
        <Pressable
          onPress={() => navigation.navigate('LogVisit')}
          style={({ pressed }) => [
            styles.logVisitButton,
            pressed && styles.buttonPressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Log a new shop visit">
          <Text style={styles.logVisitButtonText}>+ Log New Visit</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ListSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F1F5F9',
  },
  listContent: {
    padding: 16,
  },
  headerContent: {
    gap: 14,
    marginBottom: 14,
  },
  networkBanner: {
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  networkBannerOnline: {
    backgroundColor: '#F0FDF4',
    borderColor: '#86EFAC',
  },
  networkBannerOffline: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  networkTextBlock: {
    flex: 1,
    gap: 3,
  },
  networkTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  signalDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  signalDotOnline: {
    backgroundColor: '#16A34A',
  },
  signalDotOffline: {
    backgroundColor: '#DC2626',
  },
  networkTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  networkSubtitle: {
    fontSize: 12,
    lineHeight: 17,
    color: '#475569',
  },
  storageErrorBanner: {
    backgroundColor: '#FEE2E2',
    borderColor: '#EF4444',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  storageErrorText: {
    color: '#991B1B',
    fontSize: 13,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  syncNowButton: {
    backgroundColor: '#1D4ED8',
  },
  syncNowText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  retryFailedButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#DC2626',
  },
  retryFailedText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
  buttonDisabled: {
    backgroundColor: '#94A3B8',
  },
  secondaryButtonDisabled: {
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFC',
  },
  secondaryTextDisabled: {
    color: '#94A3B8',
  },
  buttonPressed: {
    opacity: 0.85,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  separator: {
    height: 10,
  },
  emptyBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 14,
    lineHeight: 20,
    color: '#64748B',
    textAlign: 'center',
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  logVisitButton: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logVisitButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
});
