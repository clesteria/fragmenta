# Task 01: 公開モード時のエクスポート機能削除

## 目的

公開モード（リードオンリー時）のアクションメニューからワークスペースのエクスポート（`.json.gz`）導線を削除し、編集可能モードのみに限定する。

## 要件・仕様

- **UI 受け渡し抑止**
  - [src/App.tsx](../../../src/App.tsx) で `TopActionBar` に渡す `onExportWorkspaceJsonGz` を `isReadOnly() ? undefined : handleExportWorkspaceJsonGz` に変更する（既存の `onSelectImportFile` と同様の制御）。
  - [src/components/layout/TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx) の `hasDataGroup()` は Export / Import の有無で判定されているため、公開モード時はデータセクションごと非表示になる。
- **E2E テストの更新**
  - [e2e/readonly-delivery.spec.ts](../../../e2e/readonly-delivery.spec.ts) の公開リードオンリー検証で、`Export workspace (.json.gz)` が非表示であることのアサーションへ変更し、ダウンロード実行アサーションを削除する。
- **設計仕様書の同期**
  - [docs/design_spec.md](../../design_spec.md) の公開モード操作制限（`単一ワークスペース .json.gz エクスポートと` の記述）およびアクションメニュー説明を更新する。

## 完了条件

- 公開モード（`isReadOnly() === true`）のアクションメニューに `Export workspace (.json.gz)` およびデータセクションが表示されないこと。
- 編集可能モードでは引き続きエクスポートが動作すること。
- `npm test` および `npm run build` がパスすること。
- `npx playwright test e2e/readonly-delivery.spec.ts --project=blink` がパスすること。
