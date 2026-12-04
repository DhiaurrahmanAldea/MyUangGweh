import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { SQLiteProvider, useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { AppState } from 'react-native';
import type {
  AppSettings,
  Category,
  CategoryId,
  ExpenseCategory,
  IncomeCategory,
  MonthSummary,
  RecurringRule,
  Transaction,
  TransactionId,
  TransactionType,
  YearMonth,
} from '../types/domain';
import { currentYearMonth, makeYearMonth, stepYearMonth } from '../utils/date';
import { createBudgetStore, initDatabase, type BudgetStore } from './store';

const DATABASE_NAME = 'pocket_ledger.db';
const MIN_SELECTABLE_MONTH = makeYearMonth(1901, 1);
const MAX_SELECTABLE_MONTH = makeYearMonth(9998, 12);
const MIN_SELECTABLE_TOTAL_MONTHS = 1901 * 12;
const MAX_SELECTABLE_TOTAL_MONTHS = 9998 * 12 + 11;

export interface SelectedMonthState {
  readonly selectedMonth: YearMonth;
  readonly setSelectedMonth: (month: YearMonth) => void;
  readonly stepSelectedMonth: (deltaMonths: number) => void;
  readonly resetToCurrentMonth: () => void;
}

interface BudgetContextValue extends SelectedMonthState {
  readonly store: BudgetStore;
}

const BudgetContext = createContext<BudgetContextValue | null>(null);

async function handleInitDatabase(db: SQLiteDatabase): Promise<void> {
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  initDatabase(db, { seedDevData: isDev });
}

function BudgetStoreProvider({ children }: { readonly children: React.ReactNode }) {
  const db = useSQLiteContext();
  const store = useMemo(() => createBudgetStore(db), [db]);
  const [selectedMonth, setSelectedMonth] = useState<YearMonth>(() => currentYearMonth());

  useEffect(() => {
    const materialize = () => {
      const todayMonth = currentYearMonth();
      store.materializeRecurringThrough(
        selectedMonth <= todayMonth ? selectedMonth : todayMonth,
      );
    };

    materialize();
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        materialize();
      }
    });

    return () => {
      subscription.remove();
    };
  }, [store, selectedMonth]);

  const stepSelectedMonth = useCallback((deltaMonths: number) => {
    setSelectedMonth((previous) => {
      const delta = Math.trunc(deltaMonths);
      if (delta === 0) {
        return previous;
      }
      if (delta < 0 && previous <= MIN_SELECTABLE_MONTH) {
        return MIN_SELECTABLE_MONTH;
      }
      if (delta > 0 && previous >= MAX_SELECTABLE_MONTH) {
        return MAX_SELECTABLE_MONTH;
      }
      const [yearStr, monthStr] = previous.split('-');
      const targetTotal = Number(yearStr) * 12 + (Number(monthStr) - 1) + delta;
      if (targetTotal <= MIN_SELECTABLE_TOTAL_MONTHS) {
        return MIN_SELECTABLE_MONTH;
      }
      if (targetTotal >= MAX_SELECTABLE_TOTAL_MONTHS) {
        return MAX_SELECTABLE_MONTH;
      }
      return stepYearMonth(previous, delta);
    });
  }, []);

  const resetToCurrentMonth = useCallback(() => {
    setSelectedMonth(currentYearMonth());
  }, []);

  const value = useMemo<BudgetContextValue>(
    () => ({
      store,
      selectedMonth,
      setSelectedMonth,
      stepSelectedMonth,
      resetToCurrentMonth,
    }),
    [store, selectedMonth, stepSelectedMonth, resetToCurrentMonth],
  );

  return <BudgetContext.Provider value={value}>{children}</BudgetContext.Provider>;
}

export function BudgetProvider({ children }: { readonly children: React.ReactNode }) {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={handleInitDatabase}>
      <BudgetStoreProvider>{children}</BudgetStoreProvider>
    </SQLiteProvider>
  );
}

function useBudgetContext(): BudgetContextValue {
  const context = useContext(BudgetContext);
  if (context === null) {
    throw new Error('Budget hooks must be used within a <BudgetProvider>');
  }
  return context;
}

export function useBudgetStore(): BudgetStore {
  return useBudgetContext().store;
}

export function useSelectedMonth(): SelectedMonthState {
  const { selectedMonth, setSelectedMonth, stepSelectedMonth, resetToCurrentMonth } =
    useBudgetContext();
  return useMemo(
    () => ({
      selectedMonth,
      setSelectedMonth,
      stepSelectedMonth,
      resetToCurrentMonth,
    }),
    [selectedMonth, setSelectedMonth, stepSelectedMonth, resetToCurrentMonth],
  );
}

export function useMonthSummary(month?: YearMonth): MonthSummary {
  const { store, selectedMonth } = useBudgetContext();
  const targetMonth = month ?? selectedMonth;
  return useSyncExternalStore(
    store.subscribe,
    useCallback(() => store.getMonthSummary(targetMonth), [store, targetMonth]),
  );
}

export function useTransaction(id: TransactionId | null): Transaction | null {
  const store = useBudgetStore();
  return useSyncExternalStore(
    store.subscribe,
    useCallback(() => (id === null ? null : store.getTransaction(id)), [store, id]),
  );
}

export function useTransactionCount(): number {
  const store = useBudgetStore();
  return useSyncExternalStore(store.subscribe, store.getTransactionCount);
}

export function useCategories(type: 'expense'): readonly ExpenseCategory[];
export function useCategories(type: 'income'): readonly IncomeCategory[];
export function useCategories(type?: TransactionType): readonly Category[];
export function useCategories(type?: TransactionType): readonly Category[] {
  const store = useBudgetStore();
  const categories = useSyncExternalStore(store.subscribe, store.getCategories);

  return useMemo(() => {
    if (type === 'expense') {
      return categories.filter((category): category is ExpenseCategory => category.type === 'expense');
    }
    if (type === 'income') {
      return categories.filter((category): category is IncomeCategory => category.type === 'income');
    }
    return categories;
  }, [categories, type]);
}

export function useCategoryMap(): ReadonlyMap<CategoryId, Category> {
  const categories = useCategories();
  return useMemo(() => {
    const map = new Map<CategoryId, Category>();
    for (const category of categories) {
      map.set(category.id, category);
    }
    return map;
  }, [categories]);
}

export function useSettings(): AppSettings {
  const store = useBudgetStore();
  return useSyncExternalStore(store.subscribe, store.getSettings);
}

export function useRecurringRules(): readonly RecurringRule[] {
  const store = useBudgetStore();
  return useSyncExternalStore(store.subscribe, store.getRecurringRules);
}
