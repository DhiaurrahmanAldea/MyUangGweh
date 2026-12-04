import { createContext, useContext } from 'react';
import type {
  MainTabKey,
  PendingTransactionsFilter,
  TransactionsTabFilter,
} from '../types/navigation';

export type SwitchTabFn = (
  tab: MainTabKey,
  filter?: TransactionsTabFilter,
) => void;

export interface MainTabsContextValue {
  readonly activeTab: MainTabKey;
  readonly switchTab: SwitchTabFn;
  readonly pendingTransactionsFilter: PendingTransactionsFilter | null;
  readonly clearPendingTransactionsFilter: () => void;
}

export const MainTabsContext = createContext<MainTabsContextValue | null>(null);
export const MainTabsActionsContext = createContext<SwitchTabFn | null>(null);

export function useMainTabs(): MainTabsContextValue {
  const context = useContext(MainTabsContext);
  if (context === null) {
    throw new Error('useMainTabs must be used inside <MainTabsPager>');
  }
  return context;
}

export function useSwitchTab(): SwitchTabFn {
  const switchTab = useContext(MainTabsActionsContext);
  if (switchTab === null) {
    throw new Error('useSwitchTab must be used inside <MainTabsPager>');
  }
  return switchTab;
}
