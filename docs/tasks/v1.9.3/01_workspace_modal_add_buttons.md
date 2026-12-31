# Task 01: ワークスペース管理モーダルの追加ボタンデザイン統一

## 目的

ワークスペース管理モーダル（`src/components/modal/WorkspaceModal.tsx`）のヘッダーに並んでいる「リモート追加（Connect remote）」と「ワークスペース追加（Create workspace）」のサイズ・形式・アイコン粒度を統一し、ヘッダーアクションの視覚的一貫性を回復する。

## 要件・仕様

- **現状の課題**
  - `Connect remote` はテキスト付き `ActionButton`（`size="xs"`, `variant="secondary"`, `<Cloud>` アイコン）。
  - `Create workspace` はアイコンのみの `IconButton`（`variant="primary"`, `<Plus>` アイコン）。
  - 隣接しているにもかかわらずサイズ・形式・情報量が揃っていない。
- **変更内容**
  - 両ボタンとも `IconButton` で同じサイズに揃える（`title` / `aria-label` は現行通り `'Connect remote'` / `'Create workspace'`）。
  - `variant`（配色）は新規作成を主アクションとして区別するため、`Connect remote` を `variant="default"`、`Create workspace` を `variant="primary"` とする。
  - アイコン構成を以下の粒度で揃える:
    - **Connect remote**: `Cloud` アイコン＋右下に小さい `Plus` バッジ（`aria-hidden="true"`）を重ねたアイコン。
    - **Create workspace**: `BookOpen` アイコン＋右下に小さい `Plus` バッジ（`aria-hidden="true"`）を重ねたアイコン。
  - バッジ表現は再利用できる小さなヘルパーコンポーネントまたはインラインの `relative` ラッパーで組み、テーマ変数（`th-*`）に従う。`aria-hidden="true"` を徹底しアクセシブルネームを汚さない。
- **テスト**
  - 既存 E2E テストで `Connect remote` / `Create workspace` ボタンをロールとアクセシブルネーム（`getByRole('button', { name: ... })`）で操作している箇所がそのままパスすることを確認する。

## 完了条件

- `Connect remote` と `Create workspace` の両ボタンが同じサイズの `IconButton` となり、右下 `+` バッジ付きの同粒度アイコンで表示されること。
- アクセシブルネーム（`aria-label`）が維持され、対象 E2E テストが意味ベースロケータでパスすること。
- `npm run format:check`、`npm test`、および `npm run build` がパスすること。
