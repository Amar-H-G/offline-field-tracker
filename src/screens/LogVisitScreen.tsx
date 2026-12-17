import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { VISIT_OUTCOMES } from '../constants/visitConfig';
import { useVisitsContext } from '../hooks/useVisits';
import { RootStackParamList } from '../navigation/AppNavigator';
import { VisitOutcome } from '../types/visit';

type Props = NativeStackScreenProps<RootStackParamList, 'LogVisit'>;

export function LogVisitScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { isOfflineSimulated, logVisit } = useVisitsContext();

  const [shopName, setShopName] = useState('');
  const [outcome, setOutcome] = useState<VisitOutcome>('Order Placed');
  const [note, setNote] = useState('');
  const [shopNameError, setShopNameError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleShopNameChange = (text: string) => {
    setShopName(text);
    if (shopNameError && text.trim().length > 0) {
      setShopNameError(null);
    }
  };

  const handleSubmit = async () => {
    const trimmedShopName = shopName.trim();
    if (trimmedShopName.length === 0) {
      setShopNameError('Shop name is required before saving.');
      return;
    }

    if (trimmedShopName.length < 2) {
      setShopNameError('Enter at least 2 characters for the shop name.');
      return;
    }

    setIsSaving(true);
    setSubmitError(null);

    try {
      await logVisit({
        shopName: trimmedShopName,
        outcome,
        note: note.trim(),
      });
      navigation.goBack();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not save visit to local storage.';
      setSubmitError(message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(24, insets.bottom + 16) },
        ]}
        keyboardShouldPersistTaps="handled">
        <View
          style={[
            styles.modeNotice,
            isOfflineSimulated
              ? styles.modeNoticeOffline
              : styles.modeNoticeOnline,
          ]}>
          <Text
            style={[
              styles.modeNoticeText,
              isOfflineSimulated
                ? styles.modeNoticeTextOffline
                : styles.modeNoticeTextOnline,
            ]}>
            {isOfflineSimulated
              ? 'Offline Mode: Visit saves safely on device as Pending.'
              : 'Online Mode: Saves locally first, then syncs automatically.'}
          </Text>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            Shop Name <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            value={shopName}
            onChangeText={handleShopNameChange}
            placeholder="e.g. Sri Lakshmi Kirana Store"
            placeholderTextColor="#94A3B8"
            style={[
              styles.input,
              shopNameError ? styles.inputError : undefined,
            ]}
            autoCapitalize="words"
            returnKeyType="next"
            maxLength={120}
            accessibilityLabel="Shop Name"
          />
          {shopNameError && (
            <Text style={styles.errorText}>{shopNameError}</Text>
          )}
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            Visit Outcome <Text style={styles.required}>*</Text>
          </Text>
          <View style={styles.outcomesList}>
            {VISIT_OUTCOMES.map(option => {
              const selected = outcome === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => setOutcome(option.value)}
                  style={[
                    styles.outcomeOption,
                    selected && styles.outcomeOptionSelected,
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}>
                  <View style={styles.outcomeHeader}>
                    <View
                      style={[
                        styles.radioOuter,
                        selected && styles.radioOuterSelected,
                      ]}>
                      {selected && <View style={styles.radioInner} />}
                    </View>
                    <Text
                      style={[
                        styles.outcomeLabel,
                        selected && styles.outcomeLabelSelected,
                      ]}>
                      {option.label}
                    </Text>
                  </View>
                  <Text style={styles.outcomeHint}>{option.shortHint}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.label}>Field Note (Optional)</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="e.g. Restock 5 cartons next Tuesday, owner requested price list"
            placeholderTextColor="#94A3B8"
            style={[styles.input, styles.noteInput]}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            maxLength={500}
            accessibilityLabel="Field Note"
          />
        </View>

        {submitError && (
          <View style={styles.submitErrorBox}>
            <Text style={styles.errorText}>{submitError}</Text>
          </View>
        )}

        <View style={styles.buttonGroup}>
          <Pressable
            onPress={handleSubmit}
            disabled={isSaving}
            style={({ pressed }) => [
              styles.saveButton,
              isSaving && styles.saveButtonDisabled,
              pressed && !isSaving && styles.buttonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Save Shop Visit">
            {isSaving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.saveButtonText}>Save Visit Offline-First</Text>
            )}
          </Pressable>

          <Pressable
            onPress={() => navigation.goBack()}
            disabled={isSaving}
            style={({ pressed }) => [
              styles.cancelButton,
              pressed && styles.buttonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Cancel and go back">
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 16,
    gap: 18,
  },
  modeNotice: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
  },
  modeNoticeOnline: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
  },
  modeNoticeOffline: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
  },
  modeNoticeText: {
    fontSize: 13,
    fontWeight: '600',
  },
  modeNoticeTextOnline: {
    color: '#1E40AF',
  },
  modeNoticeTextOffline: {
    color: '#92400E',
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  required: {
    color: '#DC2626',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
  },
  inputError: {
    borderColor: '#EF4444',
    backgroundColor: '#FEF2F2',
  },
  noteInput: {
    minHeight: 100,
    paddingTop: 12,
  },
  errorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#DC2626',
  },
  outcomesList: {
    gap: 10,
  },
  outcomeOption: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  outcomeOptionSelected: {
    borderColor: '#1D4ED8',
    backgroundColor: '#EFF6FF',
  },
  outcomeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuterSelected: {
    borderColor: '#1D4ED8',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#1D4ED8',
  },
  outcomeLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  outcomeLabelSelected: {
    color: '#1E3A8A',
  },
  outcomeHint: {
    fontSize: 12,
    color: '#64748B',
    marginLeft: 30,
  },
  submitErrorBox: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  buttonGroup: {
    gap: 10,
    marginTop: 4,
  },
  saveButton: {
    backgroundColor: '#0F172A',
    borderRadius: 12,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#64748B',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  cancelButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: '#334155',
    fontSize: 15,
    fontWeight: '700',
  },
  buttonPressed: {
    opacity: 0.85,
  },
});
