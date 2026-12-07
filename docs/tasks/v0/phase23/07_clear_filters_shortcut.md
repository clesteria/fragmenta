# Task 07: 絞り込み全解除ショートカットキーの `Shift + Escape` からの変更

## 目的

Windows 環境のブラウザにおいて `Shift + Escape` がブラウザのタスクマネージャー起動ショートカットに吸われて機能しない問題を解消し、連打誤爆や付箋選択解除（`Escape`）との競合を起こさずに絞り込みをすべて解除できる専用単キーショートカットへ変更する。

## 要件・仕様

- **ショートカットキーの変更（[src/hooks/useGlobalShortcuts.ts](../../../../src/hooks/useGlobalShortcuts.ts)）**
  - `Shift + Escape` による `onClearFilters` 発火を廃止し、ブラウザ／OS の予約キーおよび既存ショートカットと競合しない単キー（`x`）へ割り当てる。
  - `Escape` は一時モードの解除（モーダル／メニュー閉鎖、検索欄クリア、付箋選択解除、タグ整理終了）に専念させ、絞り込み解除とは独立した操作として扱う（選択を維持したまま `x` で絞り込みを変更・解除できる）。
- **ヘルプ・設計書の同期・レイアウト改善（[src/components/modal/ShortcutHelpModal.tsx](../../../../src/components/modal/ShortcutHelpModal.tsx), [src/repositories/sampleData.ts](../../../../src/repositories/sampleData.ts), [docs/design_spec.md](../../../design_spec.md)）**
  - `ShortcutHelpModal.tsx` のグローバルショートカット一覧、ガイド付箋（`sampleData.ts`）、および `docs/design_spec.md` のショートカット記述を `x` に更新する。
  - `ShortcutHelpModal.tsx` の項目数増加に対応するため、モーダル幅を `max-w-md md:max-w-3xl` に広げ、一覧を見出し付きの機能グループ単位（4 グループ）で `grid-cols-1 md:grid-cols-2`（Z 字順 2 段組）に配置する。
  - 狭幅（1 列）時のフォールバックとして `max-h-[75vh] overflow-y-auto` を設け、1 列／2 列のどちらでもグループ途中で分割されない構成とする。
- **単体テストの更新（[src/hooks/useGlobalShortcuts.test.ts](../../../../src/hooks/useGlobalShortcuts.test.ts)）**
  - `x` キー押下時の `onClearFilters` 呼び出し、および `canClearFilters === false`・`Shift + Escape` 時の非発火をテストで検証する。

## 完了条件

- 一覧画面で `x` キーにより絞り込み条件がすべて解除され、付箋の選択状態は維持されること。
- `Shift + Escape` の記述・ハンドリングが除去され、ショートカットヘルプと設計書が同期されていること。
- `ShortcutHelpModal` が PC 幅で見出し付きグループ単位の Z 字順 2 段組、狭幅で 1 列スクロール可能に表示されること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
