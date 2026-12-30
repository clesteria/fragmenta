# Task 03: Tauri 実行時の BYOS 通信（S3 / GitLab）の Rust 経由 HTTP 化

## 目的

デスクトップ版で Web 版の CORS 設定を一切変更せずに S3（Cloudflare R2 含む）および GitLab API へ通信できるよう、Tauri 実行時の HTTP 通信を Rust 側経由で実行する構成を導入する。

## 要件・仕様

- **HTTP トランスポートの抽象化と分離**
  - `src/byos/`（純粋 TypeScript 層）が `solid-js` や Tauri API へ直接依存しないよう、HTTP リクエスト実行関数（`fetch` 互換の薄いトランスポート）を注入できる構造を整理する。
  - 注入方式は**起動時登録（B案）**を採用し、`src/byos/` 内にデフォルト HTTP トランスポートの差し替え窓口（未設定時は `globalThis.fetch`）を設けて Tauri 起動時に 1 回差し替える（テスト時は `reset` で `globalThis.fetch` に戻す）。
  - 既存の各利用経路（[src/byos/providerFactory.ts](../../../src/byos/providerFactory.ts)・[src/byos/authClient.ts](../../../src/byos/authClient.ts)・[src/byos/remoteConnect.ts](../../../src/byos/remoteConnect.ts)・[src/repositories/dataTransfer.ts](../../../src/repositories/dataTransfer.ts)・[src/stores/noteRepositoryStore.ts](../../../src/stores/noteRepositoryStore.ts)・[src/stores/byosAuthStore.ts](../../../src/stores/byosAuthStore.ts)）が差し替え後のトランスポート経由で通信することを確認する。
  - Web ブラウザ実行時は従来の `fetch` を使用し、Tauri 実行時のみ独自 Rust HTTP コマンドを呼び出すアダプタを使用する。
- **独自 Rust HTTP コマンドの採用**
  - `@tauri-apps/plugin-http` ではなく独自 Rust コマンド（`reqwest` 等）を採用し、Capability での広い URL 許可（`https://*` 等）を不要とする。
  - Rust 側でも `validateByosUrl` 相当のスキーム制限（`https:` のみ、ローカル検証用途 `localhost` / `127.0.0.1` / `[::1]` に限り `http:` を許可）を強制する。
- **S3 / GitLab API との整合**
  - [src/byos/s3Storage.ts](../../../src/byos/s3Storage.ts)（SigV4 署名付きリクエスト、バイナリ送受信、ETag 取得）および GitLab API（Commits API / Repository Files API 等）の双方が、注入されたトランスポート経由で動作すること。
  - WebView の CORS 制限をバイパスするため、S3 / R2 および GitLab 側の `AllowedOrigins` に Tauri 固有オリジン（`tauri://localhost` 等）を追加しない前提を満たす。
  - 既存のタイムアウト・AbortSignal・エラー種別（競合／認証失効／ネットワークエラー等）の扱いを Web 版と同等に保つ。アダプタで `Response` を組み立てる際、`204` / `304` 等の null body ステータスではボディに `null` を渡す。
- **セキュリティ・権限（Capabilities）設計**
  - Tauri 2 の Capabilities で許可するコマンド・権限を最小限に定義する。
  - 認証情報（S3 シークレットキーや GitLab トークン）の OS キーチェーン隔離は本タスクの必須範囲外とし、将来拡張しやすい境界を維持する。
- **テスト整備**
  - 注入トランスポートを用いた単体テストで、S3 / GitLab 双方のヘッダー・ステータス・ETag・エラー変換が維持されることを検証する。

## 完了条件

- Tauri 実行時に、Web 版の CORS 設定を変更することなく S3（Cloudflare R2 含む）および GitLab API への読み書き・同期が成功すること。
- `src/byos/` が UI ランタイムおよび Tauri 固有モジュールへ直接依存しない純粋 TypeScript 層として維持されていること。
- `npm test` および `npm run build` がパスすること。
- リポジトリ層／BYOS 層の結合面を変更した場合は、対象範囲の `--project=blink` E2E がパスすること。
