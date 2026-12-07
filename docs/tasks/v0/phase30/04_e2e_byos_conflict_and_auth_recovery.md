# Task 04: BYOS 同期競合・認証復旧・画像同期の E2E テスト追加

## 目的

[Task 02](./02_byos_sync_conflict_and_auth_recovery.md) で整理した BYOS の異常系・復旧動線および画像同期について、Playwright 上で UI・IndexedDB・モック外部通信が連動するエンドツーエンドの振る舞いを検証可能な状態にする。

## 要件・仕様

- **モック方針**
  - 既存の `e2e/` 基盤（`addInitScript` ＋ `page.route`）を用いてモック完結で検証し、必要なレスポンスヘッダ（`ETag` 等）・ステータスコード（401 / 409 / 412）・リクエストペイロードを `page.route` 内で検証する（Docker 等の外部アプリは使用しない）。
- **追加する E2E シナリオ**
  - **BYOS 同期競合の収束**: [SyncConflictBanner.tsx](../../../../src/components/layout/SyncConflictBanner.tsx) / ワークスペース競合発生時に、ローカル優先およびリモート優先を選択した際の状態収束（未同期画像 Blob の破棄含む）を検証する。
  - **OAuth PKCE コールバック復帰・トークン失効復旧**: PKCE コールバック復帰およびトークン失効（401／リフレッシュ失敗）時に、未同期のローカル変更（`hasPendingChanges`）が保持されたまま再認証・再同期へ復旧できることを検証する。
  - **画像添付を含むデータの BYOS 同期**: 画像アップロードと JSON 保存を含む BYOS 同期が成功し、再読込後も画像が正しく取得・表示されることを検証する。
- **テスト独立性の確保**
  - テスト間で IndexedDB・`localStorage`・モック状態を独立させ、再現可能であることを確認する。

## 完了条件

- 追加した E2E テスト（BYOS 同期競合・OAuth 復旧・画像 BYOS 同期）が Playwright でパスすること。
- 既存の `e2e/` テスト、`npm test`、および `npm run build` がパスすること。
