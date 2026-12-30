# Task 04: Tauri ランタイム分岐を検証する E2E モック基盤の整備

## 目的

Playwright（`--project=blink`）上で Tauri ビルドの挙動を自動検証できるよう、`VITE_TAURI=true` ビルドに対する実行構成と `window.__TAURI_INTERNALS__` の最小 IPC モック基盤を整備する（Task 03 のビルド時分離を前提とする）。

## 要件・仕様

- **Playwright の Tauri ビルド実行構成**
  - `playwright.config.ts` の `webServer` に、既存の `dist-share`（4174）/ `dist-public-single`（4175）/ `dist-demo`（4176）と同じ形式で `VITE_TAURI=true` ビルド用のサーバー（`--outDir dist-tauri`、ポート `4177`、`--bypass-lock`）を追加する。
  - `.gitignore` に `dist-tauri/` を追加する。
- **IPC モックヘルパの作成**
  - `e2e/` 配下に、`page.addInitScript` で `window.__TAURI_INTERNALS__.invoke` を注入する共通ヘルパを追加する。
  - アプリ起動・保存・画面操作に必要な最小限の Tauri コマンドをメモリ上で応答できるようにする。
    - `kvStore`（`kv_load_all` / `kv_save_settings` / `kv_save_credentials`、初期値は `{ settings: '{}', credentials: '{}' }`）
    - `TauriSnapshotStore`（`snapshot_load` / `snapshot_save` / `snapshot_clear`）
    - `TauriImageStore`（`image_get` / `image_save` / `image_delete` / `image_list_ids` / `image_get_meta`）
  - `src/main.tsx` で Tauri 実行時に `setByosFetch(tauriFetch)` が適用されるため、後続タスク（Task 05 等）で `http_request` をはじめとする任意コマンドの応答をテスト単位で差し替えられる拡張口（カスタムハンドラオプション）をヘルパに用意する。
  - 既存の Web 版 E2E テストには影響させない。
- **スモークテストの追加**
  - `http://127.0.0.1:4177`（`VITE_TAURI=true` ビルド）に対してモック注入時にアプリが Tauri ビルドとして起動し、基本画面（ワークスペース設定モーダル等）が表示・操作できることを確認する E2E テストを追加する。
- **実機確認の切り分け**
  - リモート認証（システムブラウザ起動・ループバック OAuth）や OS ネイティブダイアログ等の実機依存領域は対象外とし、UI 分岐・バリデーション・状態遷移を Playwright で担保できる範囲に絞る。

## 完了条件

- 追加した `playwright.config.ts` の `dist-tauri` サーバーと E2E モックヘルパにより、`VITE_TAURI=true` ビルド（`import.meta.env.VITE_TAURI === 'true'`）をアプリとして起動・操作できること。
- `npm test`、`npm run lint` および `npm run build` がパスすること。
- 追加した E2E テストの `--project=blink` がパスすること。
