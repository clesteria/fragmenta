# Light テーマ時の選択中 FAB ボタン背景色の白系統一

## 概要

Light テーマにおいて、[BulkActionBar.tsx](../../src/components/layout/BulkActionBar.tsx) の付箋選択時サブ FAB ボタン背景が暗い色（`--th-dock-bg`）になっており Dark テーマ時と差が出ないため、Light テーマ時は白系の背景色へ変更してテーマ間の一貫性を高める。

## 現状と課題

- `BulkActionBar.tsx` の `SUB_FAB_CLASS` は `--th-dock-bg`（Light: `rgba(40, 44, 52, 0.95)`, Dark: `rgba(24, 26, 31, 0.95)` in [index.css](../../src/index.css)）を使用しており、Light テーマでもボタン背景が黒く表示される。
- Dark テーマで白背景にすると強調が強すぎる一方、Light／Dark 双方で黒いままなのもテーマ設計として一貫性に欠ける。
- 単体選択時の「編集」FAB は既に `bg-[var(--th-surface)]`（Light では白、Dark では濃色）を使用しており、サブ FAB とトーンが揃っていない。
- `--th-dock-bg` は [PendingSyncToast.tsx](../../src/components/layout/PendingSyncToast.tsx)、[UndoToast.tsx](../../src/components/layout/UndoToast.tsx)、[StatusToast.tsx](../../src/components/layout/StatusToast.tsx)、[TagManageBar.tsx](../../src/components/layout/TagManageBar.tsx) でも共有されている。

## 対応方針

- `BulkActionBar.tsx` の `SUB_FAB_CLASS` を `--th-surface` / `--th-text` / `--th-surface-hover` ベース（Light では白背景・Dark では濃色背景）へ変更するか、あるいは `--th-dock-bg` / `--th-dock-text` 自体を Light 時に白系へ変更するか（トースト・`TagManageBar` への影響範囲を含めて）整理する。
- サブ FAB の背景色変更に合わせて、`OutlinedActionBadge` の縁取り色（現在 `text-[var(--th-dock-bg)]`）および左下 `KeyHintBadge` との境界・コントラストが自然に保たれるよう調整する。
