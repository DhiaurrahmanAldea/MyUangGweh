import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCategoryMap } from '../db/BudgetProvider';
import type { RecurringRuleDraft } from '../db/store';
import {
  ALL_WEEKDAYS,
  CURRENCIES,
  MAX_NOTE_LENGTH,
  WEEKEND_WEEKDAYS,
  WORKDAY_WEEKDAYS,
  parseAmountInput,
  type AmountError,
  type Category,
  type CategoryId,
  type CurrencyCode,
  type IsoDate,
  type RecurringFrequency,
  type RecurringRule,
  type TransactionType,
  type WeekdayIndex,
  type YearMonth,
} from '../types/domain';
import {
  clampDayToMonth,
  formatFullDateLabel,
  formatShortMonthLabel,
  isoDateToYearMonth,
  sameWeekdays,
  shiftIsoDate,
  stepYearMonth,
  todayIsoDate,
} from '../utils/date';
import {
  formatEditableAmount,
  formatInputAmount,
  getAmountErrorMessage,
} from '../utils/money';
import {
  RADIUS,
  SPACING,
  useAppTheme,
  useReduceMotion,
  useResponsiveLayout,
} from '../utils/theme';
import { CalendarDropdown } from './CalendarDropdown';
import { CategoryChipGrid } from './CategoryChipGrid';
import { ScreenContainer } from './ScreenContainer';
import { SegmentedControl, type SegmentedOption } from './SegmentedControl';

interface RecurringDraftErrors {
  readonly amount?: AmountError;
  readonly categoryId?: 'required' | 'category-type-mismatch';
  readonly weekdays?: 'required';
  readonly note?: 'too-long';
}

const SCHEDULE_OPTIONS: readonly SegmentedOption<RecurringFrequency>[] = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'weekly', label: 'Weekly' },
];

const WEEKDAY_BUTTONS: readonly {
  readonly day: WeekdayIndex;
  readonly shortLabel: string;
  readonly fullLabel: string;
}[] = [
  { day: 0, shortLabel: 'Su', fullLabel: 'Sunday' },
  { day: 1, shortLabel: 'Mo', fullLabel: 'Monday' },
  { day: 2, shortLabel: 'Tu', fullLabel: 'Tuesday' },
  { day: 3, shortLabel: 'We', fullLabel: 'Wednesday' },
  { day: 4, shortLabel: 'Th', fullLabel: 'Thursday' },
  { day: 5, shortLabel: 'Fr', fullLabel: 'Friday' },
  { day: 6, shortLabel: 'Sa', fullLabel: 'Saturday' },
];

const WEEKDAY_PRESETS: readonly {
  readonly label: string;
  readonly days: readonly WeekdayIndex[];
}[] = [
  { label: 'Weekdays', days: WORKDAY_WEEKDAYS },
  { label: 'Every day', days: ALL_WEEKDAYS },
  { label: 'Weekends', days: WEEKEND_WEEKDAYS },
];

export interface RecurringRuleModalProps {
  readonly visible: boolean;
  readonly editingRule?: RecurringRule | null;
  readonly currency: CurrencyCode;
  readonly categories: readonly Category[];
  readonly defaultStartMonth: YearMonth;
  readonly onClose: () => void;
  readonly onSave: (draft: RecurringRuleDraft) => void;
}

export function RecurringRuleModal({
  visible,
  editingRule = null,
  currency,
  categories,
  defaultStartMonth,
  onClose,
  onSave,
}: RecurringRuleModalProps) {
  const theme = useAppTheme();
  const reduceMotion = useReduceMotion();
  const { horizontalPadding } = useResponsiveLayout();
  const insets = useSafeAreaInsets();

  const ruleTypeOptions = useMemo<readonly SegmentedOption<TransactionType>[]>(
    () => [
      { value: 'expense', label: 'Expense', activeColor: theme.colors.negative },
      { value: 'income', label: 'Income', activeColor: theme.colors.positive },
    ],
    [theme.colors.negative, theme.colors.positive],
  );

  const [ruleType, setRuleType] = useState<TransactionType>('expense');
  const [ruleAmountText, setRuleAmountText] = useState('');
  const [ruleCategoryId, setRuleCategoryId] = useState<CategoryId | null>(null);
  const [ruleFrequency, setRuleFrequency] =
    useState<RecurringFrequency>('monthly');
  const [ruleDayOfMonth, setRuleDayOfMonth] = useState(1);
  const [ruleStartMonth, setRuleStartMonth] =
    useState<YearMonth>(defaultStartMonth);
  const [ruleWeekdays, setRuleWeekdays] =
    useState<readonly WeekdayIndex[]>(WORKDAY_WEEKDAYS);
  const [ruleStartDate, setRuleStartDate] = useState<IsoDate>(() =>
    todayIsoDate(),
  );
  const [ruleExcludedDates, setRuleExcludedDates] = useState<
    readonly IsoDate[]
  >([]);
  const [startCalendarVisible, setStartCalendarVisible] = useState(false);
  const [skipCalendarVisible, setSkipCalendarVisible] = useState(false);
  const [ruleNote, setRuleNote] = useState('');
  const [ruleErrors, setRuleErrors] = useState<RecurringDraftErrors>({});

  const wasVisibleRef = useRef(false);

  useEffect(() => {
    const wasVisible = wasVisibleRef.current;
    wasVisibleRef.current = visible;
    if (visible && !wasVisible) {
      setStartCalendarVisible(false);
      setSkipCalendarVisible(false);
      setRuleErrors({});

      if (editingRule) {
        setRuleType(editingRule.type);
        setRuleAmountText(formatEditableAmount(editingRule.amount, currency));
        setRuleCategoryId(editingRule.categoryId);
        setRuleFrequency(editingRule.frequency);
        setRuleDayOfMonth(editingRule.dayOfMonth);
        setRuleStartMonth(editingRule.startMonth);
        setRuleWeekdays(
          editingRule.weekdays.length > 0
            ? [...editingRule.weekdays]
            : WORKDAY_WEEKDAYS,
        );
        setRuleStartDate(
          editingRule.startDate ?? clampDayToMonth(editingRule.startMonth, 1),
        );
        setRuleExcludedDates([...editingRule.excludedDates]);
        setRuleNote(editingRule.note);
      } else {
        setRuleType('expense');
        setRuleAmountText('');
        setRuleCategoryId(null);
        setRuleFrequency('monthly');
        setRuleDayOfMonth(1);
        setRuleStartMonth(defaultStartMonth);
        setRuleWeekdays(WORKDAY_WEEKDAYS);
        setRuleStartDate(todayIsoDate());
        setRuleExcludedDates([]);
        setRuleNote('');
      }
    }
  }, [visible, editingRule, currency, defaultStartMonth]);

  const categoryById = useCategoryMap();

  const ruleModalCategories = useMemo(
    () => categories.filter((category) => category.type === ruleType),
    [categories, ruleType],
  );

  const handleSelectRuleType = useCallback(
    (nextType: TransactionType) => {
      if (nextType === ruleType) {
        return;
      }
      setRuleType(nextType);
      setRuleCategoryId(null);
      setRuleErrors((prev) => ({ ...prev, categoryId: undefined }));
    },
    [ruleType],
  );

  const handleSelectFrequency = useCallback((nextFrequency: RecurringFrequency) => {
    setRuleFrequency(nextFrequency);
    setStartCalendarVisible(false);
    setSkipCalendarVisible(false);
    setRuleErrors((prev) =>
      prev.weekdays !== undefined ? { ...prev, weekdays: undefined } : prev,
    );
  }, []);

  const handleRuleAmountChange = useCallback(
    (raw: string) => {
      setRuleAmountText(formatInputAmount(raw, currency));
      setRuleErrors((prev) =>
        prev.amount !== undefined ? { ...prev, amount: undefined } : prev,
      );
    },
    [currency],
  );

  const handleSelectRuleCategory = useCallback((id: CategoryId) => {
    setRuleCategoryId(id);
    setRuleErrors((prev) =>
      prev.categoryId !== undefined ? { ...prev, categoryId: undefined } : prev,
    );
  }, []);

  const handleStepDayOfMonth = useCallback((delta: number) => {
    setRuleDayOfMonth((prev) => Math.min(31, Math.max(1, prev + delta)));
  }, []);

  const handleSelectWeekdayPreset = useCallback(
    (days: readonly WeekdayIndex[]) => {
      setRuleWeekdays([...days]);
      setRuleErrors((prev) =>
        prev.weekdays !== undefined ? { ...prev, weekdays: undefined } : prev,
      );
    },
    [],
  );

  const handleToggleWeekday = useCallback((day: WeekdayIndex) => {
    setRuleWeekdays((prev) => {
      const next = prev.includes(day)
        ? prev.filter((item) => item !== day)
        : [...prev, day].sort((a, b) => a - b);
      return next;
    });
    setRuleErrors((prev) =>
      prev.weekdays !== undefined ? { ...prev, weekdays: undefined } : prev,
    );
  }, []);

  const handleStepStartDate = useCallback((deltaDays: number) => {
    setRuleStartDate((prev) => shiftIsoDate(prev, deltaDays));
  }, []);

  const handleSelectStartDate = useCallback((date: IsoDate) => {
    setRuleStartDate(date);
    setStartCalendarVisible(false);
  }, []);

  const handleToggleExcludedDate = useCallback((date: IsoDate) => {
    setRuleExcludedDates((prev) =>
      prev.includes(date)
        ? prev.filter((item) => item !== date)
        : [...prev, date].sort(),
    );
  }, []);

  const handleRemoveExcludedDate = useCallback((date: IsoDate) => {
    setRuleExcludedDates((prev) => prev.filter((item) => item !== date));
  }, []);

  const handleSaveRule = useCallback(() => {
    let hasError = false;
    let amountError: AmountError | undefined;
    let categoryError: RecurringDraftErrors['categoryId'];
    let weekdaysError: RecurringDraftErrors['weekdays'];
    let noteError: RecurringDraftErrors['note'];

    const amountResult = parseAmountInput(ruleAmountText, currency);
    if (!amountResult.ok) {
      amountError = amountResult.error;
      hasError = true;
    }

    if (ruleCategoryId === null) {
      categoryError = 'required';
      hasError = true;
    } else {
      const matched = categoryById.get(ruleCategoryId);
      if (!matched || matched.type !== ruleType) {
        categoryError = 'category-type-mismatch';
        hasError = true;
      }
    }

    if (ruleFrequency === 'weekly' && ruleWeekdays.length === 0) {
      weekdaysError = 'required';
      hasError = true;
    }

    const trimmedNote = ruleNote.trim();
    if (trimmedNote.length > MAX_NOTE_LENGTH) {
      noteError = 'too-long';
      hasError = true;
    }

    if (hasError || !amountResult.ok || ruleCategoryId === null) {
      setRuleErrors({
        ...(amountError ? { amount: amountError } : {}),
        ...(categoryError ? { categoryId: categoryError } : {}),
        ...(weekdaysError ? { weekdays: weekdaysError } : {}),
        ...(noteError ? { note: noteError } : {}),
      });
      return;
    }

    const baseDraft = {
      ...(editingRule ? { id: editingRule.id } : {}),
      type: ruleType,
      amount: amountResult.value,
      categoryId: ruleCategoryId,
      dayOfMonth: ruleDayOfMonth,
      note: trimmedNote,
      isActive: editingRule ? editingRule.isActive : true,
      frequency: ruleFrequency,
    };

    if (ruleFrequency === 'weekly') {
      onSave({
        ...baseDraft,
        startMonth: isoDateToYearMonth(ruleStartDate),
        weekdays: ruleWeekdays,
        startDate: ruleStartDate,
        excludedDates: ruleExcludedDates,
      });
      return;
    }

    onSave({
      ...baseDraft,
      startMonth: ruleStartMonth,
    });
  }, [
    categoryById,
    currency,
    editingRule,
    onSave,
    ruleAmountText,
    ruleCategoryId,
    ruleDayOfMonth,
    ruleExcludedDates,
    ruleFrequency,
    ruleNote,
    ruleStartDate,
    ruleStartMonth,
    ruleType,
    ruleWeekdays,
  ]);

  const currencyConfig = CURRENCIES[currency];
  const prefixLabel =
    currencyConfig.symbolPosition === 'prefix-space'
      ? `${currencyConfig.symbol} `
      : currencyConfig.symbol;
  const amountKeyboardType =
    currencyConfig.decimals === 0 ? 'number-pad' : 'decimal-pad';

  return (
    <Modal
      visible={visible}
      animationType={reduceMotion ? 'none' : 'slide'}
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={[styles.modalRoot, { backgroundColor: theme.colors.canvas }]}
        behavior="padding"
      >
        <View
          style={[
            styles.modalHeader,
            {
              backgroundColor: theme.colors.surface,
              borderBottomColor: theme.colors.divider,
              paddingTop: Platform.OS === 'android' ? insets.top : 0,
              minHeight: 56 + (Platform.OS === 'android' ? insets.top : 0),
            },
          ]}
        >
          <ScreenContainer
            style={[
              styles.modalHeaderInner,
              {
                paddingHorizontal: Math.max(
                  SPACING.sm,
                  horizontalPadding - SPACING.sm,
                ),
              },
            ]}
          >
            <Pressable
              onPress={onClose}
              android_ripple={{
                color: theme.colors.ripple,
                borderless: true,
                radius: 24,
              }}
              style={({ pressed }) => [
                styles.modalCloseButton,
                Platform.OS !== 'android' &&
                  pressed && { backgroundColor: theme.colors.surfaceMuted },
              ]}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={24} color={theme.colors.text} />
            </Pressable>

            <Text
              style={[
                theme.typography.sectionTitle,
                { color: theme.colors.text },
              ]}
            >
              {editingRule ? 'Edit recurring rule' : 'New recurring rule'}
            </Text>

            <View style={styles.modalHeaderSpacer} />
          </ScreenContainer>
        </View>

        <ScrollView
          style={styles.modalScroll}
          contentContainerStyle={[
            styles.modalScrollContent,
            { paddingHorizontal: horizontalPadding },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ScreenContainer style={styles.modalColumn}>
            <SegmentedControl
              value={ruleType}
              onChange={handleSelectRuleType}
              options={ruleTypeOptions}
            />

            <View
              style={[
                styles.fieldCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: ruleErrors.amount
                    ? theme.colors.negative
                    : theme.colors.border,
                },
              ]}
            >
              <Text
                style={[
                  theme.typography.caption,
                  styles.fieldLabel,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Amount
              </Text>
              <View style={styles.amountInputRow}>
                <Text
                  style={[
                    theme.typography.pageTitle,
                    styles.currencyPrefix,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {prefixLabel}
                </Text>
                <TextInput
                  value={ruleAmountText}
                  onChangeText={handleRuleAmountChange}
                  placeholder="0"
                  placeholderTextColor={theme.colors.textMuted}
                  keyboardType={amountKeyboardType}
                  returnKeyType="done"
                  style={[
                    theme.typography.display,
                    styles.amountInput,
                    { color: theme.colors.text },
                  ]}
                  accessibilityLabel="Recurring amount"
                />
              </View>
              {ruleErrors.amount ? (
                <Text
                  style={[
                    theme.typography.caption,
                    { color: theme.colors.negative },
                  ]}
                >
                  {getAmountErrorMessage(ruleErrors.amount)}
                </Text>
              ) : null}
            </View>

            <View style={styles.fieldBlock}>
              <Text
                style={[
                  theme.typography.caption,
                  styles.fieldLabel,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Category
              </Text>
              <CategoryChipGrid
                categories={ruleModalCategories}
                selectedCategoryId={ruleCategoryId}
                onSelect={handleSelectRuleCategory}
                error={
                  ruleErrors.categoryId
                    ? ruleErrors.categoryId === 'required'
                      ? 'Select a category.'
                      : 'Category does not match type.'
                    : undefined
                }
              />
            </View>

            <View style={styles.fieldBlock}>
              <Text
                style={[
                  theme.typography.caption,
                  styles.fieldLabel,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Schedule
              </Text>
              <SegmentedControl
                value={ruleFrequency}
                onChange={handleSelectFrequency}
                options={SCHEDULE_OPTIONS}
              />
            </View>

            {ruleFrequency === 'monthly' ? (
              <>
                <View
                  style={[
                    styles.fieldCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      theme.typography.caption,
                      styles.fieldLabel,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Day of month
                  </Text>
                  <View style={styles.stepperRow}>
                    <Pressable
                      onPress={() => handleStepDayOfMonth(-1)}
                      disabled={ruleDayOfMonth <= 1}
                      android_ripple={{ color: theme.colors.ripple }}
                      style={({ pressed }) => [
                        styles.stepperButton,
                        {
                          backgroundColor:
                            Platform.OS !== 'android' && pressed
                              ? theme.colors.surfaceMuted
                              : theme.colors.canvas,
                          borderColor: theme.colors.border,
                          opacity: ruleDayOfMonth <= 1 ? 0.45 : 1,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Decrease day of month"
                    >
                      <Ionicons
                        name="remove"
                        size={18}
                        color={theme.colors.text}
                      />
                    </Pressable>

                    <View
                      style={[
                        styles.stepperValueBox,
                        {
                          backgroundColor: theme.colors.canvas,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          theme.typography.bodyStrong,
                          styles.stepperValue,
                          { color: theme.colors.text },
                        ]}
                      >
                        {`Day ${ruleDayOfMonth}`}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => handleStepDayOfMonth(1)}
                      disabled={ruleDayOfMonth >= 31}
                      android_ripple={{ color: theme.colors.ripple }}
                      style={({ pressed }) => [
                        styles.stepperButton,
                        {
                          backgroundColor:
                            Platform.OS !== 'android' && pressed
                              ? theme.colors.surfaceMuted
                              : theme.colors.canvas,
                          borderColor: theme.colors.border,
                          opacity: ruleDayOfMonth >= 31 ? 0.45 : 1,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Increase day of month"
                    >
                      <Ionicons name="add" size={18} color={theme.colors.text} />
                    </Pressable>
                  </View>
                  <Text
                    style={[
                      theme.typography.caption,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    Shorter months use the last day of the month.
                  </Text>
                </View>

                <View
                  style={[
                    styles.fieldCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      theme.typography.caption,
                      styles.fieldLabel,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Start month
                  </Text>
                  <View style={styles.stepperRow}>
                    <Pressable
                      onPress={() =>
                        setRuleStartMonth((prev) => stepYearMonth(prev, -1))
                      }
                      android_ripple={{ color: theme.colors.ripple }}
                      style={({ pressed }) => [
                        styles.stepperButton,
                        {
                          backgroundColor:
                            Platform.OS !== 'android' && pressed
                              ? theme.colors.surfaceMuted
                              : theme.colors.canvas,
                          borderColor: theme.colors.border,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Previous start month"
                    >
                      <Ionicons
                        name="chevron-back"
                        size={18}
                        color={theme.colors.text}
                      />
                    </Pressable>

                    <View
                      style={[
                        styles.stepperValueBox,
                        {
                          backgroundColor: theme.colors.canvas,
                          borderColor: theme.colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          theme.typography.bodyStrong,
                          styles.stepperValue,
                          { color: theme.colors.text },
                        ]}
                      >
                        {formatShortMonthLabel(ruleStartMonth)}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() =>
                        setRuleStartMonth((prev) => stepYearMonth(prev, 1))
                      }
                      android_ripple={{ color: theme.colors.ripple }}
                      style={({ pressed }) => [
                        styles.stepperButton,
                        {
                          backgroundColor:
                            Platform.OS !== 'android' && pressed
                              ? theme.colors.surfaceMuted
                              : theme.colors.canvas,
                          borderColor: theme.colors.border,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Next start month"
                    >
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={theme.colors.text}
                      />
                    </Pressable>
                  </View>
                </View>
              </>
            ) : (
              <>
                <View
                  style={[
                    styles.fieldCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: ruleErrors.weekdays
                        ? theme.colors.negative
                        : theme.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      theme.typography.caption,
                      styles.fieldLabel,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Repeat on
                  </Text>

                  <View style={styles.presetRow}>
                    {WEEKDAY_PRESETS.map((preset) => {
                      const active = sameWeekdays(
                        ruleWeekdays,
                        preset.days,
                      );
                      return (
                        <Pressable
                          key={preset.label}
                          onPress={() => handleSelectWeekdayPreset(preset.days)}
                          android_ripple={{ color: theme.colors.ripple }}
                          style={({ pressed }) => [
                            styles.presetChip,
                            {
                              backgroundColor: active
                                ? theme.colors.accentSoft
                                : Platform.OS !== 'android' && pressed
                                  ? theme.colors.surfaceMuted
                                  : theme.colors.canvas,
                              borderColor: active
                                ? theme.colors.accent
                                : theme.colors.border,
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text
                            style={[
                              theme.typography.caption,
                              styles.presetChipText,
                              {
                                color: active
                                  ? theme.colors.accent
                                  : theme.colors.textSecondary,
                              },
                            ]}
                          >
                            {preset.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.weekdayRow}>
                    {WEEKDAY_BUTTONS.map(({ day, shortLabel, fullLabel }) => {
                      const selected = ruleWeekdays.includes(day);
                      return (
                        <Pressable
                          key={day}
                          onPress={() => handleToggleWeekday(day)}
                          android_ripple={{ color: theme.colors.ripple }}
                          style={({ pressed }) => [
                            styles.weekdayButton,
                            {
                              backgroundColor: selected
                                ? theme.colors.accent
                                : Platform.OS !== 'android' && pressed
                                  ? theme.colors.surfaceMuted
                                  : theme.colors.canvas,
                              borderColor: selected
                                ? theme.colors.accent
                                : theme.colors.border,
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={fullLabel}
                          accessibilityState={{ selected }}
                        >
                          <Text
                            style={[
                              theme.typography.caption,
                              styles.weekdayButtonText,
                              {
                                color: selected
                                  ? theme.colors.onAccent
                                  : theme.colors.text,
                              },
                            ]}
                          >
                            {shortLabel}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {ruleErrors.weekdays ? (
                    <Text
                      style={[
                        theme.typography.caption,
                        { color: theme.colors.negative },
                      ]}
                    >
                      Select at least one day of the week.
                    </Text>
                  ) : null}
                </View>

                <View
                  style={[
                    styles.fieldCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      theme.typography.caption,
                      styles.fieldLabel,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Start date
                  </Text>
                  <View style={styles.stepperRow}>
                    <Pressable
                      onPress={() => handleStepStartDate(-1)}
                      android_ripple={{ color: theme.colors.ripple }}
                      style={({ pressed }) => [
                        styles.stepperButton,
                        {
                          backgroundColor:
                            Platform.OS !== 'android' && pressed
                              ? theme.colors.surfaceMuted
                              : theme.colors.canvas,
                          borderColor: theme.colors.border,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Previous start date"
                    >
                      <Ionicons
                        name="chevron-back"
                        size={18}
                        color={theme.colors.text}
                      />
                    </Pressable>

                    <Pressable
                      onPress={() =>
                        setStartCalendarVisible((prev) => !prev)
                      }
                      android_ripple={{ color: theme.colors.ripple }}
                      style={({ pressed }) => [
                        styles.stepperValueBox,
                        styles.dateValueButton,
                        {
                          backgroundColor:
                            Platform.OS !== 'android' && pressed
                              ? theme.colors.surfaceMuted
                              : theme.colors.canvas,
                          borderColor: startCalendarVisible
                            ? theme.colors.accent
                            : theme.colors.border,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Start date ${formatFullDateLabel(ruleStartDate)}`}
                      accessibilityState={{ expanded: startCalendarVisible }}
                    >
                      <Ionicons
                        name="calendar-outline"
                        size={16}
                        color={theme.colors.accent}
                      />
                      <Text
                        style={[
                          theme.typography.bodyStrong,
                          styles.stepperValue,
                          { color: theme.colors.text },
                        ]}
                        numberOfLines={1}
                      >
                        {formatFullDateLabel(ruleStartDate)}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handleStepStartDate(1)}
                      android_ripple={{ color: theme.colors.ripple }}
                      style={({ pressed }) => [
                        styles.stepperButton,
                        {
                          backgroundColor:
                            Platform.OS !== 'android' && pressed
                              ? theme.colors.surfaceMuted
                              : theme.colors.canvas,
                          borderColor: theme.colors.border,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Next start date"
                    >
                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={theme.colors.text}
                      />
                    </Pressable>
                  </View>

                  <CalendarDropdown
                    visible={startCalendarVisible}
                    selectedDate={ruleStartDate}
                    onSelectDate={handleSelectStartDate}
                  />
                </View>

                <View
                  style={[
                    styles.fieldCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      theme.typography.caption,
                      styles.fieldLabel,
                      { color: theme.colors.textSecondary },
                    ]}
                  >
                    Skip dates / holidays (optional)
                  </Text>
                  <Text
                    style={[
                      theme.typography.caption,
                      { color: theme.colors.textMuted },
                    ]}
                  >
                    Exclude holidays or days off when this should not run.
                  </Text>

                  {ruleExcludedDates.length > 0 ? (
                    <View style={styles.skipChipsWrap}>
                      {ruleExcludedDates.map((date) => (
                        <Pressable
                          key={date}
                          onPress={() => handleRemoveExcludedDate(date)}
                          android_ripple={{ color: theme.colors.ripple }}
                          style={({ pressed }) => [
                            styles.skipChip,
                            {
                              backgroundColor:
                                Platform.OS !== 'android' && pressed
                                  ? theme.colors.surfaceMuted
                                  : theme.colors.canvas,
                              borderColor: theme.colors.border,
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={`Remove skip date ${formatFullDateLabel(date)}`}
                        >
                          <Text
                            style={[
                              theme.typography.caption,
                              { color: theme.colors.text },
                            ]}
                          >
                            {formatFullDateLabel(date)}
                          </Text>
                          <Ionicons
                            name="close-circle"
                            size={16}
                            color={theme.colors.textMuted}
                          />
                        </Pressable>
                      ))}
                    </View>
                  ) : null}

                  <Pressable
                    onPress={() => setSkipCalendarVisible((prev) => !prev)}
                    android_ripple={{ color: theme.colors.ripple }}
                    style={({ pressed }) => [
                      styles.skipPickerToggle,
                      {
                        backgroundColor:
                          Platform.OS !== 'android' && pressed
                            ? theme.colors.surfaceMuted
                            : theme.colors.accentSoft,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: skipCalendarVisible }}
                  >
                    <Ionicons
                      name={
                        skipCalendarVisible
                          ? 'checkmark-outline'
                          : 'calendar-outline'
                      }
                      size={16}
                      color={theme.colors.accent}
                    />
                    <Text
                      style={[
                        theme.typography.caption,
                        styles.skipPickerToggleText,
                        { color: theme.colors.accent },
                      ]}
                    >
                      {skipCalendarVisible
                        ? 'Done picking dates'
                        : 'Add skip dates'}
                    </Text>
                  </Pressable>

                  <CalendarDropdown
                    visible={skipCalendarVisible}
                    selectedDate={ruleStartDate}
                    selectedDates={ruleExcludedDates}
                    onSelectDate={handleToggleExcludedDate}
                  />
                </View>
              </>
            )}

            <View
              style={[
                styles.fieldCard,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: ruleErrors.note
                    ? theme.colors.negative
                    : theme.colors.border,
                },
              ]}
            >
              <Text
                style={[
                  theme.typography.caption,
                  styles.fieldLabel,
                  { color: theme.colors.textSecondary },
                ]}
              >
                Note (optional)
              </Text>
              <TextInput
                value={ruleNote}
                onChangeText={(text) => {
                  setRuleNote(text);
                  setRuleErrors((prev) =>
                    prev.note !== undefined ? { ...prev, note: undefined } : prev,
                  );
                }}
                placeholder="e.g. Monthly rent, Salary"
                placeholderTextColor={theme.colors.textMuted}
                maxLength={MAX_NOTE_LENGTH}
                returnKeyType="done"
                style={[
                  theme.typography.body,
                  styles.noteInput,
                  { color: theme.colors.text },
                ]}
                accessibilityLabel="Recurring note"
              />
              {ruleErrors.note ? (
                <Text
                  style={[
                    theme.typography.caption,
                    { color: theme.colors.negative },
                  ]}
                >
                  {`Note must be ${MAX_NOTE_LENGTH} characters or fewer.`}
                </Text>
              ) : null}
            </View>
          </ScreenContainer>
        </ScrollView>

        <View
          style={[
            styles.modalFooter,
            {
              backgroundColor: theme.colors.surface,
              borderTopColor: theme.colors.divider,
              paddingHorizontal: horizontalPadding,
              paddingBottom: Math.max(insets.bottom, SPACING.md),
            },
          ]}
        >
          <ScreenContainer>
            <Pressable
              onPress={handleSaveRule}
              android_ripple={{ color: theme.colors.ripple }}
              style={({ pressed }) => [
                styles.saveButton,
                {
                  backgroundColor:
                    Platform.OS !== 'android' && pressed
                      ? theme.colors.accentPressed
                      : theme.colors.accent,
                },
              ]}
              accessibilityRole="button"
            >
              <Text
                style={[
                  theme.typography.sectionTitle,
                  { color: theme.colors.onAccent },
                ]}
              >
                {editingRule ? 'Save changes' : 'Save recurring rule'}
              </Text>
            </Pressable>
          </ScreenContainer>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
  },
  modalHeader: {
    borderBottomWidth: 1,
    justifyContent: 'center',
  },
  modalHeaderInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  modalCloseButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeaderSpacer: {
    width: 48,
    height: 48,
  },
  modalScroll: {
    flex: 1,
  },
  modalScrollContent: {
    paddingTop: SPACING.lg,
    paddingBottom: 28,
  },
  modalColumn: {
    gap: 14,
  },
  fieldBlock: {
    gap: SPACING.sm,
  },
  fieldCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: SPACING.md,
    gap: SPACING.sm,
  },
  fieldLabel: {
    fontWeight: '600',
  },
  amountInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  currencyPrefix: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  amountInput: {
    flex: 1,
    fontSize: 28,
    lineHeight: 34,
    fontVariant: ['tabular-nums'],
    paddingVertical: SPACING.xs,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  stepperButton: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValueBox: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  dateValueButton: {
    flexDirection: 'row',
    gap: SPACING.xs,
    overflow: 'hidden',
  },
  stepperValue: {
    fontVariant: ['tabular-nums'],
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  presetChip: {
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipText: {
    fontWeight: '600',
  },
  weekdayRow: {
    flexDirection: 'row',
    gap: 6,
  },
  weekdayButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayButtonText: {
    fontWeight: '700',
  },
  skipChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  skipChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    overflow: 'hidden',
  },
  skipPickerToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  skipPickerToggleText: {
    fontWeight: '600',
  },
  noteInput: {
    paddingVertical: SPACING.xs,
    minHeight: 36,
  },
  modalFooter: {
    paddingTop: SPACING.md,
    borderTopWidth: 1,
  },
  saveButton: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
