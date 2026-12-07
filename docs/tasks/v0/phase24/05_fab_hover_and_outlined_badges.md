# Task 05: FAB のホバー強調追加とプラスマイナスアイコンの袋文字化

## 目的

画面右下のメイン FAB（新規作成・編集）のホバー時視認性を高め、サブ FAB のプラスマイナス付きアイコンを縮小・位置ずらしなしで明瞭に表示する。

## 要件・仕様

- **メイン FAB のホバー強調表現追加（[src/App.tsx](../../../../src/App.tsx), [src/components/layout/BulkActionBar.tsx](../../../../src/components/layout/BulkActionBar.tsx)）**
  - 新規作成 FAB（`App.tsx`）および編集 FAB（`BulkActionBar.tsx`）に `hover:scale-105 hover:shadow-xl` と `motion-reduce:transition-none` を追加する。
- **プラスマイナス付きアイコンの袋文字化・中央配置（[src/components/layout/BulkActionBar.tsx](../../../../src/components/layout/BulkActionBar.tsx)）**
  - `TagActionIcon`（タグ追加／解除）および `LinkCreateIcon`（連結先作成）において、メインアイコン（`TagIcon` / `Link2`）の縮小・`translate` ずらしを廃止し、通常サイズ（`h-4.5 w-4.5`）で中央配置する。
  - `+` / `-` バッジを荷札の傾き反転（Task 04）に合わせた右下（`-right-1 -bottom-1`）へ配置する。
  - 背面ストローク（`stroke-[7]`）にボタン背景色（通常時 `--th-dock-bg`、ホバー時 `--th-surface`、ポップオーバー展開中 `--th-accent`）を連動させ、前面ストローク（`stroke-[2.75]`）を重ねることで袋文字（縁取り）を表現する。

## 完了条件

- 新規作成・編集 FAB のホバー時にスケールとシャドウの強調が働くこと。
- タグ追加／解除・連結先作成 FAB のメインアイコンが他ボタンと同等サイズで中央配置され、右下の `+` / `-` が通常・ホバー・アクティブの各状態で背景色と一致した袋文字として視認できること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
