# 未テストの store / hook への単体テスト追加

- **想定区分（目安）**: OTHER

## 概要

対応する `*.test.ts` が存在しない `src/stores/` および `src/hooks/` のモジュールについて、単体テストを整備する。

## 現状と課題

以下のファイルに対応する単体テストが存在しない。

- `src/stores/`:
  - [sourceErrorNotifications.ts](../../src/stores/sourceErrorNotifications.ts)
  - [themeStore.ts](../../src/stores/themeStore.ts)
  - [viewPreferencesStore.ts](../../src/stores/viewPreferencesStore.ts)
- `src/hooks/`:
  - [shortcutDefinitions.ts](../../src/hooks/shortcutDefinitions.ts)
  - [useBackdropScrollLock.ts](../../src/hooks/useBackdropScrollLock.ts)
  - [useContextMenu.ts](../../src/hooks/useContextMenu.ts)
  - [useSuggestionNavigation.ts](../../src/hooks/useSuggestionNavigation.ts)

## 対応方針

- ストアの単体テストでは `createRoot` でリアクティブスコープを生成し、終了時に `dispose` する規約に従って各モジュールのテストを追加する。
- `shortcutDefinitions.ts` のような定義・マッピング系はキー衝突や必須項目の整合性チェックをテストする。
- 純粋関数抽出や既存テストとの役割重複がある場合は、不要なラッパーテストを増やさず振る舞いの境界のみ検証する。
