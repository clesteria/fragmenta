# TopActionBar の操作メニュー `role="menu"` 見直し

- **想定区分（目安）**: PATCH

## 概要

`TopActionBar.tsx` の Display and actions menu に付与されている `role="menu"` を、複合ウィジェットを含むポップオーバーとして適切な ARIA ロール構成へ見直す。

## 現状と課題

- `src/components/layout/TopActionBar.tsx:793` で `role="menu" aria-label="Display and actions menu"` を指定しているが、内部に `role="switch"`（L842）、`role="group"`（L873, L917, L1013）、`role="listbox"`（L975）、通常の `<button>`（Export / Import / Auto sync / Sync now）が混在している。
- WAI-ARIA 仕様上、`role="menu"` のインタラクティブ子要素は `menuitem` / `menuitemcheckbox` / `menuitemradio` のみが原則であり、スクリーンリーダーやアクセシビリティツールの解釈と乖離している。
- 複数の E2E テストが `getByRole('menu', { name: 'Display and actions menu' })` に依存している。
  - `e2e/byos-recovery-and-images.spec.ts:294, 297`
  - `e2e/public-single-workspace.spec.ts:120`
  - `e2e/readonly-delivery.spec.ts:142`

## 対応方針

- `role="menu"` からポップオーバーパネルとして妥当なロール（例: `role="dialog"` やラベル付き領域）へ移行するか、純粋なメニュー項目群と設定コントロール群を構造的に分離する。
- `useDismissableLayer` やフォーカス管理（初期フォーカス・Escape 復帰・矢印キー移動）がロール変更後も破綻しないことを確認する。
- 依存する上記 E2E テストのロケータを新しいロールに合わせて更新する。
