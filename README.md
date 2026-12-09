<p align="center">
  <img src="./assets/icon.png" alt="MyUangGweh app icon" width="108" />
</p>

<h1 align="center">MyUangGweh</h1>

<p align="center">
  Offline-first personal budgeting app for Android and iOS built with Expo, React Native, TypeScript, and local SQLite (<code>expo-sqlite</code>). Track monthly income and expenses, manage recurring bills and workday commutes, inspect spending by category, and keep all financial records stored locally on your device.
</p>

## Screenshots

| Home | Transactions | Reports | Categories |
| :---: | :---: | :---: | :---: |
| <img src="./docs/screenshots/home.jpg" alt="Home dashboard" width="200" /> | <img src="./docs/screenshots/transactions.jpg" alt="Transactions list" width="200" /> | <img src="./docs/screenshots/reports.jpg" alt="Monthly reports" width="200" /> | <img src="./docs/screenshots/categories.jpg" alt="Categories" width="200" /> |

## Features

- **Monthly dashboard & calendar picker:** Tap the center-top month header to open a year and 12-month calendar picker (`1901` to `9998`), or step month by month. View remaining balance (with optional carry-over from prior months), total income and expenses, a **Funds spent** progress bar, category budget alerts, and recent transactions.
- **Transactions:** Add, edit, and delete income or expense entries with live currency formatting, category chips, an expandable calendar dropdown (`Today`, `Yesterday`, day stepper, month grid), optional receipt photo proof from gallery or camera, and optional notes.
- **Transactions list:** Grouped by date with daily net totals, All / Expense / Income and category filters, and long-press delete reveal with a timed **Undo** banner.
- **Monthly & weekly recurring rules:**
  - **Monthly rules** (rent, salary, subscriptions) with month-end day clamping (for example, day 31 clamps to Feb 28 or Feb 29).
  - **Weekly / workday rules** (for example, Mon to Fri work commute) with custom weekday selection (`Weekdays`, `Every day`, `Weekends`, or any days), a start date picker, and **holiday skip dates** picked directly from an inline calendar.
  - Tap any rule in **Settings** to edit its schedule, amount, or add future holidays.
  - Weekly entries materialize automatically up through today on launch and foreground resume. Deleting a generated entry (such as a sick day) keeps that date skipped unless you tap **Undo**.
- **Categories & budgets:** Built-in default categories plus custom categories with **44 icons**, **24 color swatches**, and optional monthly budget limits on expense categories (alerts at 80%, 100%, and over budget). Deleting a custom category safely reassigns its transactions and rules to `Other`.
- **Monthly reports:** Month-over-month expense comparison, responsive SVG donut chart, ranked category breakdown with percentage shares and budget status, and tap-through filtering into the transactions list.
- **Swipeable navigation:** Native 1-to-1 horizontal tab sliding across **Home**, **Transactions**, **Reports**, and **Categories** with a floating capsule tab bar.
- **Multi-currency, dark mode, and CSV export:** Supports `IDR` (default), `USD`, `EUR`, `SGD`, `GBP`, and `JPY` using pure integer minor-unit math, `System` / `Light` / `Dark` themes, and RFC-4180 CSV export with spreadsheet formula neutralization.

## Tech Stack

- **Framework:** Expo SDK 58, React Native 0.88, React 19, TypeScript (strict mode)
- **Database:** `expo-sqlite` (local `pocket_ledger.db`, WAL mode, foreign keys enabled, schema v4 with idempotent migrations)
- **Navigation & UI:** `@react-navigation/native-stack`, custom `Animated.ScrollView` horizontal tab pager, `react-native-svg`, `@expo/vector-icons`
- **Tests:** Node built-in `node:test` + `node:sqlite` via `tsx` (27 unit and SQLite integration tests)

## Project Structure

```text
.
├── App.tsx                       App root, SafeAreaProvider, BudgetProvider, navigation theme
├── app.json                      Expo config (app name, version, icons, Android/iOS settings)
├── eas.json                      EAS Build profiles (development, preview APK, production)
├── components/
│   ├── CalendarDropdown.tsx      Expandable month/day calendar picker (single & multi-date)
│   ├── CategoryChipGrid.tsx      Selectable category chip grid
│   ├── CategoryEditorModal.tsx   Create and edit category modal (44 icons, 24 colors, budgets)
│   ├── FloatingAddButton.tsx     Floating "+" action button
│   ├── MonthHeader.tsx           Month stepper header with year/month calendar modal
│   ├── ReceiptPickerCard.tsx     Gallery/camera receipt upload and full-screen preview
│   ├── RecurringRuleModal.tsx    Create/edit monthly & weekly recurring rules + skip dates
│   ├── ScreenContainer.tsx       Centered responsive max-width wrapper
│   ├── SegmentedControl.tsx      Accessible segmented tab control
│   ├── SpendingDonutChart.tsx    SVG donut chart for category spending
│   ├── SpentProgressBar.tsx      Monthly funds-spent progress bar
│   ├── SummaryCardRow.tsx        Remaining balance, carry-over, income, and expense summary
│   ├── TransactionRow.tsx        Memoized transaction row with long-press delete reveal
│   └── UndoToast.tsx             Timed undo banner after delete
├── db/
│   ├── BudgetProvider.tsx        SQLite provider, AppState foreground sync, and React hooks
│   ├── parsers.ts                SQLite row boundary parsers
│   ├── schema.ts                 Schema DDL (v1-v4 migrations) and default categories
│   ├── seed.ts                   Dev-only sample data seeder and reset helper
│   ├── store.test.ts             SQLite integration tests (node:sqlite)
│   └── store.ts                  Synchronous SQLite store with indexed range queries & caching
├── screens/
│   ├── CategoriesScreen.tsx      Category management and budget limits
│   ├── DashboardScreen.tsx       Monthly overview, budget alerts, and recent transactions
│   ├── MainTabsContext.ts        Split tab navigation and action contexts
│   ├── MainTabsPager.tsx         Horizontal paging tab container and capsule tab bar
│   ├── ReportsScreen.tsx         Month-over-month comparison, donut chart, breakdown
│   ├── RootNavigator.tsx         Native stack hosting MainTabs, TransactionForm, Settings
│   ├── SettingsScreen.tsx        Currency, carry-over, theme, recurring rules, CSV export
│   ├── TransactionFormScreen.tsx Add/edit transaction form
│   └── TransactionsScreen.tsx    Date-grouped transaction list with filters and undo delete
├── types/
│   ├── domain.ts                 Branded types, currency configs, 44 icons, draft validators
│   └── navigation.ts             React Navigation parameter types
└── utils/
    ├── csv.ts                    RFC-4180 CSV serializer with formula neutralization
    ├── date.ts                   Local calendar helpers, weekday math, schedule formatting
    ├── money.test.ts             Unit tests for money, dates, CSV, receipts, and schedules
    ├── money.ts                  Pure integer minor-unit math and monthly summaries
    ├── receipt.ts                Persistent local receipt image storage helper
    └── theme.ts                  Light/dark palettes, 24 category colors, shared reduce-motion
```

## Getting Started

### Prerequisites

- Node.js 22.5 or newer (required for built-in `node:sqlite` in `npm test`)
- npm
- Expo Go on Android or iOS for quick testing, or EAS CLI for standalone APK builds

### Install dependencies

```bash
npm install
```

### Run with Expo Go

```bash
npx expo start
```

For a clean start without dev sample data (for example, sharing a preview with iPhone users over tunnel):

```bash
npx expo start --no-dev --minify --tunnel
```

### Type check and tests

```bash
npm run typecheck
npm test
```

## Building an Android APK (EAS Build)

1. Install EAS CLI and log in:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Build the installable Android APK using the `preview` profile in `eas.json`:
   ```bash
   eas build -p android --profile preview
   ```
3. Download and install the APK from the link printed by EAS. Future updates with the same package ID (`com.aldea.myuanggweh`) and EAS keystore install in place without wiping local SQLite data.

## Data & Privacy

- All transactions, categories, recurring rules, and receipt images are stored locally on your device (`pocket_ledger.db` and the app's `receipts/` folder).
- No backend, no account login, and no analytics.
- Dev sample data seeds only in development mode (`__DEV__ === true`) on an empty database; release/preview builds start clean.
