# Task 04: ストア・UI 層のエラーメッセージ日英切り替え対応とテスト整合

## 目的

Task 03 で整備したエラーメッセージ日英対応基盤をアプリケーションのストア・フック・UI コンポーネントへ接続し、設定ロケール（`ja` / `en`）に応じて画面上に表示されるすべてのエラーメッセージが切り替わるようにする。

## 要件・仕様

- **ストア・フック層のエラー解決（`src/stores/`, `src/hooks/`）**
  - `notesStore`, `workspacesStore`, `dataTransferStore`, `byosAuthStore`, `byosSyncStore`, `useByosAuth`, `useTheme` 等でエラーを捕捉して状態（`error`, `importError`, Toast 通知等）へセットする際、Task 03 の解決ヘルパーを用いて現在の `locale()` に応じたエラー文言へ変換する。
  - ストア・フック内に直接記述されている英語のみのフォールバック文言（例：`'Failed to import data'`, `'Failed to read import file'` 等）も日英対応（`LocalizedText`）化する。

- **UI コンポーネント層のエラー解決（`src/components/`）**
  - モーダル・フォーム・バナー等で直接エラー文言を組み立てている箇所（例：`WorkspaceModal.tsx`, `WorkspaceEditModal.tsx`, `StorageSettingsModal.tsx`, `DeckModal.tsx` 等のフォールバックエラー文言）を `getLocalizedText(locale(), ...)` およびエラー解決ヘルパーで日英対応化する。
  - `ImportConfirmModal.tsx` のエラー表示タイトル等、文として扱われる見出し・説明の整合を確認する。

- **既存テスト・E2E テストの整合（`src/**/*.test.ts`, `e2e/`）**
  - ストア・フックの単体テストおよび `e2e/` 配下のテスト（`byos-mock.spec.ts`, `byos-recovery-and-images.spec.ts`, `import-export.spec.ts`, `readonly-delivery.spec.ts` 等）でロケール別のエラー表示・期待値が破綻しないよう確認・更新する。

## 完了条件

- `ja` 設定時にインポートエラー、BYOS 認証・同期・競合エラー、ワークスペース／カード／デッキ／テーマ操作エラー等が日本語で表示され、`en` 設定時は英語で表示されること。
- `npm test`、`npm run build`、`npm run lint` がすべてパスすること。
