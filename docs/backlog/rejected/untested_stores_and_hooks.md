# 未テストの store / hook への単体テスト追加

## 概要

対応する `*.test.ts` が存在しない `src/stores/`（`sourceErrorNotifications.ts`, `themeStore.ts`, `viewPreferencesStore.ts`）および `src/hooks/`（`shortcutDefinitions.ts`, `useBackdropScrollLock.ts`, `useContextMenu.ts`, `useSuggestionNavigation.ts`）に個別の単体テストファイルを追加する案。

## 棄却理由（実装しない背景）

- **ロジック本体はすでに別テストでカバー済み**:
  - `shortcutDefinitions.ts` は [useGlobalShortcuts.test.ts](../../../src/hooks/useGlobalShortcuts.test.ts) で `MOD_ALLOWED_KEYS`・`formatShortcutKeys`・`SHORTCUT_HELP_GROUPS`・`SHORTCUT_COMMAND_META` の整合性が検証されている。
  - `sourceErrorNotifications.ts`（`useSourceErrorNotifications.test.ts`）、`viewPreferencesStore.ts`（`useViewPreferences.test.ts`）、`themeStore.ts`（`useTheme.test.ts`）、`useBackdropScrollLock.ts`（`scrollLockUtils.test.ts`）、`useContextMenu.ts`（`menuUtils.test.ts`）、`useSuggestionNavigation.ts`（`suggestionNavigationUtils.test.ts`）は、いずれも純粋ロジックや判定処理が対応する `*.test.ts` で単体テスト済みとなっている。
- **Node テスト環境と DOM 依存薄ラッパーの役割分担**:
  - 本リポジトリの Vitest は `environment: 'node'` で運用しており、`jsdom` / `happy-dom` を導入していない。
  - 上記の未テストファイルの大半は DOM イベント・`window.getComputedStyle`・`matchMedia`・`scrollIntoView`・SolidJS の `createEffect` を繋ぐだけの薄いラッパーであり、手組みの `vi.stubGlobal` モックを増やすよりも Playwright の E2E テスト（実際のブラウザ挙動検証）で網羅する方が保守性・信頼性が高い。
- **今後の扱い**:
  - 新たに複雑な状態遷移や純粋ロジックを store / hook へ追加する場合は、従来どおり純粋関数または独立ストアとして切り出して単体テストを整備する。
