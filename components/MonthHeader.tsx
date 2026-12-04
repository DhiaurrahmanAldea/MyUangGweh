import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { YearMonth } from '../types/domain';
import {
  SHORT_MONTH_NAMES,
  currentYearMonth,
  formatMonthLabel,
  makeYearMonth,
} from '../utils/date';
import {
  useAppTheme,
  useReduceMotion,
  useResponsiveLayout,
} from '../utils/theme';
import { ScreenContainer } from './ScreenContainer';

const MIN_YEAR = 1901;
const MAX_YEAR = 9998;
const MIN_MONTH = makeYearMonth(MIN_YEAR, 1);
const MAX_MONTH = makeYearMonth(MAX_YEAR, 12);

export interface MonthHeaderProps {
  readonly month: YearMonth;
  readonly onPrev: () => void;
  readonly onNext: () => void;
  readonly onSelectMonth: (month: YearMonth) => void;
  readonly onResetToday?: () => void;
  readonly onOpenSettings: () => void;
}

export function MonthHeader({
  month,
  onPrev,
  onNext,
  onSelectMonth,
  onResetToday,
  onOpenSettings,
}: MonthHeaderProps) {
  const theme = useAppTheme();
  const reduceMotion = useReduceMotion();
  const { horizontalPadding } = useResponsiveLayout();
  const todayMonth = currentYearMonth();
  const currentYear = Number(todayMonth.slice(0, 4));
  const isCurrentMonth = month === todayMonth;
  const label = formatMonthLabel(month);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState(() => Number(month.slice(0, 4)));

  const openPicker = useCallback(() => {
    setPickerYear(Number(month.slice(0, 4)));
    setPickerOpen(true);
  }, [month]);

  const closePicker = useCallback(() => {
    setPickerOpen(false);
  }, []);

  const handleJumpThisMonth = useCallback(() => {
    if (onResetToday) {
      onResetToday();
    } else {
      onSelectMonth(currentYearMonth());
    }
    closePicker();
  }, [onResetToday, onSelectMonth, closePicker]);

  const canStepPrevMonth = month > MIN_MONTH;
  const canStepNextMonth = month < MAX_MONTH;
  const canStepPrevYear = pickerYear > MIN_YEAR;
  const canStepNextYear = pickerYear < MAX_YEAR;
  const showThisMonth = !isCurrentMonth || pickerYear !== currentYear;

  return (
    <ScreenContainer
      style={[
        styles.container,
        {
          paddingHorizontal: Math.max(
            theme.spacing.md,
            horizontalPadding - theme.spacing.sm,
          ),
        },
      ]}
    >
      <View style={styles.sideSpacer} />

      <View style={styles.monthControls}>
        <Pressable
          onPress={onPrev}
          disabled={!canStepPrevMonth}
          android_ripple={
            canStepPrevMonth
              ? {
                  color: theme.colors.ripple,
                  borderless: true,
                  radius: 24,
                }
              : undefined
          }
          style={({ pressed }) => [
            styles.iconButton,
            !canStepPrevMonth && styles.disabledButton,
            Platform.OS !== 'android' &&
              pressed &&
              canStepPrevMonth && { backgroundColor: theme.colors.surfaceMuted },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          accessibilityState={{ disabled: !canStepPrevMonth }}
        >
          <Ionicons
            name="chevron-back"
            size={20}
            color={canStepPrevMonth ? theme.colors.text : theme.colors.textMuted}
          />
        </Pressable>

        <Pressable
          onPress={openPicker}
          android_ripple={{ color: theme.colors.ripple }}
          style={({ pressed }) => [
            styles.monthLabelButton,
            {
              borderRadius: theme.radius.pill,
              paddingHorizontal: theme.spacing.md,
              paddingVertical: theme.spacing.sm,
              backgroundColor:
                Platform.OS !== 'android' && pressed
                  ? theme.colors.surfaceMuted
                  : !isCurrentMonth
                    ? theme.colors.accentSoft
                    : 'transparent',
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`${label}, open month and year calendar`}
        >
          <Text
            style={[
              theme.typography.sectionTitle,
              styles.monthLabel,
              { color: !isCurrentMonth ? theme.colors.accent : theme.colors.text },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.82}
          >
            {label}
          </Text>
          <Ionicons
            name="chevron-down"
            size={15}
            color={
              !isCurrentMonth ? theme.colors.accent : theme.colors.textSecondary
            }
          />
        </Pressable>

        <Pressable
          onPress={onNext}
          disabled={!canStepNextMonth}
          android_ripple={
            canStepNextMonth
              ? {
                  color: theme.colors.ripple,
                  borderless: true,
                  radius: 24,
                }
              : undefined
          }
          style={({ pressed }) => [
            styles.iconButton,
            !canStepNextMonth && styles.disabledButton,
            Platform.OS !== 'android' &&
              pressed &&
              canStepNextMonth && { backgroundColor: theme.colors.surfaceMuted },
          ]}
          accessibilityRole="button"
          accessibilityLabel="Next month"
          accessibilityState={{ disabled: !canStepNextMonth }}
        >
          <Ionicons
            name="chevron-forward"
            size={20}
            color={canStepNextMonth ? theme.colors.text : theme.colors.textMuted}
          />
        </Pressable>
      </View>

      <Pressable
        onPress={onOpenSettings}
        android_ripple={{
          color: theme.colors.ripple,
          borderless: true,
          radius: 24,
        }}
        style={({ pressed }) => [
          styles.iconButton,
          Platform.OS !== 'android' &&
            pressed && { backgroundColor: theme.colors.surfaceMuted },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Settings"
      >
        <Ionicons
          name="settings-outline"
          size={20}
          color={theme.colors.text}
        />
      </Pressable>

      <Modal
        visible={pickerOpen}
        transparent={true}
        animationType={reduceMotion ? 'none' : 'fade'}
        statusBarTranslucent={true}
        onRequestClose={closePicker}
      >
        <Pressable
          accessible={false}
          onPress={closePicker}
          style={[
            styles.modalBackdrop,
            {
              backgroundColor: theme.colors.modalBackdrop,
              padding: theme.spacing.xl,
            },
          ]}
        >
          <Pressable
            accessible={false}
            accessibilityViewIsModal={true}
            onPress={(event) => event.stopPropagation()}
            style={[
              styles.dialogCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderRadius: theme.radius.lg,
                padding: theme.spacing.lg,
                gap: theme.spacing.md,
              },
            ]}
          >
            <View style={styles.yearHeader}>
              <Pressable
                onPress={() =>
                  setPickerYear((prev) => Math.max(MIN_YEAR, prev - 1))
                }
                disabled={!canStepPrevYear}
                android_ripple={
                  canStepPrevYear
                    ? {
                        color: theme.colors.ripple,
                        borderless: true,
                        radius: 24,
                      }
                    : undefined
                }
                style={({ pressed }) => [
                  styles.iconButton,
                  !canStepPrevYear && styles.disabledButton,
                  Platform.OS !== 'android' &&
                    pressed &&
                    canStepPrevYear && {
                      backgroundColor: theme.colors.surfaceMuted,
                    },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Previous year"
                accessibilityState={{ disabled: !canStepPrevYear }}
              >
                <Ionicons
                  name="chevron-back"
                  size={20}
                  color={
                    canStepPrevYear
                      ? theme.colors.text
                      : theme.colors.textMuted
                  }
                />
              </Pressable>

              <Text
                style={[
                  theme.typography.pageTitle,
                  styles.yearTitle,
                  { color: theme.colors.text },
                ]}
                accessibilityRole="header"
                numberOfLines={1}
              >
                {String(pickerYear)}
              </Text>

              <Pressable
                onPress={() =>
                  setPickerYear((prev) => Math.min(MAX_YEAR, prev + 1))
                }
                disabled={!canStepNextYear}
                android_ripple={
                  canStepNextYear
                    ? {
                        color: theme.colors.ripple,
                        borderless: true,
                        radius: 24,
                      }
                    : undefined
                }
                style={({ pressed }) => [
                  styles.iconButton,
                  !canStepNextYear && styles.disabledButton,
                  Platform.OS !== 'android' &&
                    pressed &&
                    canStepNextYear && {
                      backgroundColor: theme.colors.surfaceMuted,
                    },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Next year"
                accessibilityState={{ disabled: !canStepNextYear }}
              >
                <Ionicons
                  name="chevron-forward"
                  size={20}
                  color={
                    canStepNextYear
                      ? theme.colors.text
                      : theme.colors.textMuted
                  }
                />
              </Pressable>
            </View>

            <View
              style={[
                styles.divider,
                { backgroundColor: theme.colors.divider },
              ]}
            />

            <View
              style={[
                styles.monthGrid,
                { marginHorizontal: -theme.spacing.xs },
              ]}
            >
              {SHORT_MONTH_NAMES.map((shortName, index) => {
                const candidate = makeYearMonth(pickerYear, index + 1);
                const isSelected = candidate === month;
                const isCurrentRealMonth =
                  candidate === todayMonth && candidate !== month;
                const fullMonthLabel = formatMonthLabel(candidate);

                return (
                  <View
                    key={candidate}
                    style={[styles.monthCell, { padding: theme.spacing.xs }]}
                  >
                    <Pressable
                      onPress={() => {
                        onSelectMonth(candidate);
                        closePicker();
                      }}
                      android_ripple={{ color: theme.colors.ripple }}
                      style={({ pressed }) => [
                        styles.monthCellButton,
                        { borderRadius: theme.radius.md },
                        isSelected
                          ? {
                              backgroundColor:
                                Platform.OS !== 'android' && pressed
                                  ? theme.colors.accentPressed
                                  : theme.colors.accent,
                            }
                          : isCurrentRealMonth
                            ? {
                                borderWidth: 1.5,
                                borderColor: theme.colors.accent,
                                backgroundColor:
                                  Platform.OS !== 'android' && pressed
                                    ? theme.colors.accentSoft
                                    : 'transparent',
                              }
                            : {
                                backgroundColor:
                                  Platform.OS !== 'android' && pressed
                                    ? theme.colors.surfaceMuted
                                    : 'transparent',
                              },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={
                        candidate === todayMonth
                          ? `${fullMonthLabel}, current month`
                          : fullMonthLabel
                      }
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text
                        style={[
                          theme.typography.body,
                          {
                            color: isSelected
                              ? theme.colors.onAccent
                              : isCurrentRealMonth
                                ? theme.colors.accent
                                : theme.colors.text,
                            fontWeight: isSelected
                              ? '700'
                              : isCurrentRealMonth
                                ? '600'
                                : '500',
                          },
                        ]}
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.85}
                      >
                        {shortName}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <View style={styles.footerRow}>
              {showThisMonth ? (
                <Pressable
                  onPress={handleJumpThisMonth}
                  android_ripple={{ color: theme.colors.ripple }}
                  style={({ pressed }) => [
                    styles.footerButton,
                    {
                      borderRadius: theme.radius.sm,
                      paddingHorizontal: theme.spacing.md,
                    },
                    Platform.OS !== 'android' &&
                      pressed && {
                        backgroundColor: theme.colors.surfaceMuted,
                      },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="This month"
                  accessibilityHint="Jumps to the current month"
                >
                  <Text
                    style={[
                      theme.typography.bodyStrong,
                      { color: theme.colors.accent },
                    ]}
                    numberOfLines={1}
                  >
                    This month
                  </Text>
                </Pressable>
              ) : (
                <View />
              )}

              <Pressable
                onPress={closePicker}
                android_ripple={{ color: theme.colors.ripple }}
                style={({ pressed }) => [
                  styles.footerButton,
                  {
                    borderRadius: theme.radius.sm,
                    paddingHorizontal: theme.spacing.md,
                  },
                  Platform.OS !== 'android' &&
                    pressed && {
                      backgroundColor: theme.colors.surfaceMuted,
                    },
                ]}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <Text
                  style={[
                    theme.typography.bodyStrong,
                    { color: theme.colors.textSecondary },
                  ]}
                  numberOfLines={1}
                >
                  Close
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
    minHeight: 56,
  },
  sideSpacer: {
    width: 48,
    height: 48,
  },
  monthControls: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.38,
  },
  monthLabelButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 0,
    minWidth: 48,
    minHeight: 48,
    maxWidth: 210,
    flexShrink: 1,
    overflow: 'hidden',
  },
  monthLabel: {
    flexShrink: 1,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    borderWidth: 1,
  },
  yearHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  yearTitle: {
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  monthCell: {
    width: '33.333%',
  },
  monthCellButton: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    overflow: 'hidden',
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  footerButton: {
    minHeight: 48,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
