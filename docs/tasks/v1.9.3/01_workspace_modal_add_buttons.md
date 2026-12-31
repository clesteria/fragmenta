# Task 01: ワークスペース管理モーダルのヘッダーアクションボタンデザイン統一

## 目的

ワークスペース管理モーダル（`src/components/modal/WorkspaceModal.tsx`）のヘッダーに並んでいる「リモート追加（Connect remote）」と「ワークスペース追加（Create workspace）」、およびフッターに単独配置されていた「全ワークスペースエクスポート（Export all）」のサイズ・形式・配置・アイコン粒度を統一し、モーダル全体の操作と視覚的一貫性を回復する。

## 要件・仕様

- **現状の課題**
  - `Connect remote` はテキスト付き `ActionButton`（`size="xs"`, `variant="secondary"`, `<Cloud>` アイコン）。
  - `Create workspace` はアイコンのみの `IconButton`（`variant="primary"`, `<Plus>` アイコン）。
  - `Export all workspaces (.json.gz)` はフッターの単独行にテキスト付き `ActionButton`（`variant="secondary"`, `<Download>` アイコン）として配置されている。
  - モーダル全体の操作ボタンにもかかわらずサイズ・形式・配置・情報量が揃っていない。
- **変更内容**
  - 3 ボタンともヘッダー右側の `actions` 内に同じサイズの `IconButton` として並べる（左から `Export all` → `Connect remote` → `Create workspace`）。
    - `Export all` は `props.onExportAllWorkspaces` が渡されている場合のみ表示し、フッター行は削除する。
    - `title` / `aria-label` は現行通り `'Export all workspaces (.json.gz)'`（実行中は `'Exporting...'`）/ `'Connect remote'` / `'Create workspace'` とする。
  - `variant`（配色）は新規作成を主アクションとして区別するため、`Export all` と `Connect remote` を `variant="default"`、`Create workspace` を `variant="primary"` とする。
  - アイコン構成を以下の粒度で揃える:
    - **Export all**: `Download` アイコン（`h-4.5 w-4.5`, `aria-hidden="true"`）。追加操作ではないため `+` バッジは付けない。
    - **Connect remote**: `Cloud` アイコン＋右下に小さい `Plus` バッジ（`aria-hidden="true"`）を重ねたアイコン。
    - **Create workspace**: `BookOpen` アイコン＋右下に小さい `Plus` バッジ（`aria-hidden="true"`）を重ねたアイコン。
  - バッジ表現は再利用できる小さなヘルパーコンポーネントまたはインラインの `relative` ラッパーで組み、テーマ変数（`th-*`）に従う。`aria-hidden="true"` を徹底しアクセシブルネームを汚さない。また、ラッパーは `inline-flex` ではなく `flex`（`h-4.5 w-4.5`）とし、`line-height` による縦長化を防いで元の `IconButton` と同じ正方形比率を保つ。
- **テスト**
  - 既存 E2E テストで `Export all workspaces (.json.gz)` / `Connect remote` / `Create workspace` ボタンをロールとアクセシブルネーム（`getByRole('button', { name: ... })`）で操作している箇所がそのままパスすることを確認する。

## 完了条件

- `Export all`・`Connect remote`・`Create workspace` の 3 ボタンがヘッダー内の同じサイズの `IconButton` として並び、フッターの単独行が削除されていること。
- `Connect remote`・`Create workspace` が右下 `+` バッジ付きの同粒度アイコンで表示され、正方形比率が保たれていること。
- アクセシブルネーム（`aria-label`）が維持され、対象 E2E テストが意味ベースロケータでパスすること。
- `npm run format:check`、`npm test`、および `npm run build` がパスすること。
