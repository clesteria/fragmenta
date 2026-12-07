# Task 14: Light テーマ時の選択中 FAB ボタン背景色の白系統一

## 目的

Light テーマにおいて、[BulkActionBar.tsx](../../../../src/components/layout/BulkActionBar.tsx) の付箋選択時サブ FAB ボタン背景が暗い色（`--th-dock-bg`）になっており Dark テーマ時と差が出ないため、Light テーマ時は白系の背景色へ変更してテーマ間の一貫性を高める。

## 要件・仕様

- **サブ FAB 背景色のテーマ対応**
  - `BulkActionBar.tsx` の `SUB_FAB_CLASS` を `--th-surface` / `--th-text` / `--th-surface-hover` ベース（Light では白背景・Dark では濃色背景）へ変更するか、あるいは `--th-dock-bg` / `--th-dock-text` 自体の Light 時定義を見直す（[PendingSyncToast.tsx](../../../../src/components/layout/PendingSyncToast.tsx)、[UndoToast.tsx](../../../../src/components/layout/UndoToast.tsx)、[StatusToast.tsx](../../../../src/components/layout/StatusToast.tsx)、[TagManageBar.tsx](../../../../src/components/layout/TagManageBar.tsx) への影響範囲を含めて整理する）。
- **バッジ・境界のコントラスト調整**
  - サブ FAB の背景色変更に合わせて、`OutlinedActionBadge` の縁取り色および左下 `KeyHintBadge` との境界・コントラストが自然に保たれるよう調整する。

## 完了条件

- Light テーマ時に選択中サブ FAB ボタンが単体「編集」FAB と揃った白系トーンで表示されること。
- Dark テーマ時の視認性・コントラストが損なわれないこと。
- `npm test` および `npm run build` がパスすること。
