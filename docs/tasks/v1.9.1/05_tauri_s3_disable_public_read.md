# Task 05: Tauri 版 S3 設定での公開閲覧専用の廃止と認証キー必須化

## 目的

デスクトップ版（Tauri）ではキーなし公開 URL のみのリーダー用途を想定しない仕様とし、S3 設定フォームの `Public read URL` 入力欄を非表示にした上で、キー未設定での保存をブロックする。

## 要件・仕様

- **フォーム表示制御**
  - `src/components/modal/ByosConfigFields.tsx` で `import.meta.env.VITE_TAURI !== 'true'` のときのみ `Public read URL (optional, for R2.dev / CDN)` 入力欄を描画する。
  - Tauri ビルド時（`import.meta.env.VITE_TAURI === 'true'`）では `S3NoticeConfirmDialog` の 3 項目目（Public Read 運用の注意点）を非表示にする。なお、1・2 項目目（CORS 設定・ブラウザ内保持の表現）の Tauri 向け文言調整は [remote_connect_form_simplification.md](../../backlog/remote_connect_form_simplification.md) で対応する。
- **キーなし設定のブロックと `s3PublicUrl` のクリア**
  - Tauri ビルド時（`import.meta.env.VITE_TAURI === 'true'`）に S3 互換設定を保存する際、有効なアクセスキー（新規入力値または再利用可能な保存済みキー）がない場合はバリデーションエラーで保存をブロックする。
  - Tauri ビルド時の S3 保存時は `s3PublicUrl` を空文字（`''`）にクリアする（エクスポート JSON には `byosConfig` が含まれないため、Web 版とのデータ移行に影響しない）。
- **Tauri 版で `Remove keys` を押したときの挙動**
  - `src/stores/byosAuthStore.ts` の `handleLogout` および `src/components/modal/WorkspaceEditModal.tsx` の `onLogout` で、Tauri ビルド時かつ `provider === 's3'` のキー削除時は `s3AccessKeyId` / `s3SecretAccessKey` のクリアと同時に `mode` を `'local'` へ切り替える（データ消失を避けつつ、キーなし S3 状態を作らない。GitLab の `Log out` には影響させない）。
- **Web 版・ストレージ層の互換維持**
  - `src/byos/s3Storage.ts` の公開 URL 読み取り処理自体は Web 版と共通のまま維持し、Web 版の挙動には影響させない。
- **関連文言の整合**
  - Tauri 版の S3 入力欄は `src/components/modal/PublicAuthModal.tsx` の表記を踏襲し、以下に変更する。
    - ラベル: `Access Key ID` / `Secret Access Key`（`(edit only)` を外す）
    - `Access Key ID` プレースホルダ: `Access Key ID`（`Secret Access Key` は `••••••••` のまま）
    - `Auth status`（キー未設定時）: `Not set (keys required)`
- **単体テスト・E2E 検証**
  - `src/stores/byosAuthStore.test.ts` 等で `vi.stubEnv('VITE_TAURI', 'true')` / `vi.unstubAllEnvs()` を用い、Tauri ビルド時の `handleLogout`（S3 キー削除＋`mode: 'local'` 切替）および S3 キー必須バリデーション・`s3PublicUrl` クリアの単体テストを追加する。
  - Task 04 で整備した Tauri E2E モック基盤を用い、Tauri ビルドでの非表示・保存ブロック・`Remove keys` 時の挙動を検証するテストを追加する。

## 完了条件

- Tauri ビルド時（`import.meta.env.VITE_TAURI === 'true'`）に S3 設定フォームの `Public read URL` 入力欄および `S3NoticeConfirmDialog` の Public Read 注意点が非表示となり、有効なアクセスキーなしでの保存がブロックされ、保存時に `s3PublicUrl` がクリアされること。
- Tauri ビルド時に S3 の `Remove keys` を実行すると、キーがクリアされて `mode` が `'local'` へ切り替わり、キーなし S3 状態が残らないこと。
- Web ビルド時（`import.meta.env.VITE_TAURI !== 'true'`）には引き続き `Public read URL` 入力欄が表示され、既存挙動に影響がないこと。
- Tauri ビルド時のアクセスキー関連ラベル・プレースホルダ・`Auth status` が上記仕様と一致していること。
- `npm test`、`npm run lint`、`npm run build` および `VITE_TAURI=true npm run build` がパスすること。
- 追加・変更した E2E テストの `--project=blink` がパスすること。
