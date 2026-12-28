# Task 02: S3 バケット名形式検証の導入

## 目的

S3 互換ストレージ設定の `s3Bucket` に対して AWS S3 準拠の形式検証を一律導入し、Virtual-Hosted Style（`s3ForcePathStyle === false`）時の意図しないホスト名解釈や URL 破損、および保存時の設定ミスを防止する。

## 要件・仕様

- **バケット名検証ヘルパーの追加**
  - `src/byos/config.ts` に `validateS3BucketName` 等の検証ヘルパーを追加し、`validateByosUrl` と同様に `allowEmpty` をサポートしつつ `createLocalizedError` で日英エラーを返す（`s3PublicUrl` のみの読み取り専用構成や GitLab プロバイダ選択時の空 `s3Bucket` を誤拒否しない）。
  - 検証ルールは **AWS S3 準拠** とする:
    - 長さ 3〜63 文字。
    - 使用可能文字は英小文字・数字・ハイフン・ドット（`/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/`）。
    - 連続ドット `..` を禁止。
    - IP アドレス形式（例: `192.168.1.1`）を禁止。
    - `/`・`\`・`@`・`:`・`?`・`#`・空白・制御文字・大文字を拒否。
- **適用範囲と検証箇所**
  - **`s3ForcePathStyle` にかかわらず一律検証** とする。
  - 設定保存時（`src/byos/config.ts` の `sanitizeByosConfigForSave`）で検証し、不正値はエラーを送出する。
  - 公開環境変数解決時（`src/byos/config.ts` の `resolvePublicWorkspaceEnvConfig`）で `VITE_S3_BUCKET` が指定かつ不正な場合は、既存の `VITE_S3_ENDPOINT` 等と同様に `config: null` と日英 `warning` を返す。
  - 保存済み設定・環境変数読込時（`src/byos/config.ts` の `normalizeByosConfig` / `getDefaultByosConfig`）では `sanitizeLoadedByosUrl` と同様に不正値をフォールバックする。
  - URL 構築時（`src/byos/s3Storage.ts` の `S3StorageProvider.buildObjectUrl`）では、`s3PublicUrl` の早期 return 後・Path-Style / Virtual-Hosted Style 分岐前にバケット名を検証する。
- **単体テスト整備**
  - `src/byos/config.test.ts` および `src/byos/s3Storage.test.ts` に正常系・異常系（文字数不足/超過・大文字・連続ドット・IP 形式・不正文字混入・`s3ForcePathStyle` 両モード・`allowEmpty` 等）の単体テストを追加する。

## 完了条件

- `s3ForcePathStyle` の値にかかわらず、設定保存時・公開環境変数解決時・URL 構築時で AWS S3 準拠のバケット名検証が機能すること。
- `s3PublicUrl` のみの読み取り専用構成および GitLab プロバイダ選択時の空 `s3Bucket` が誤拒否されないこと。
- `npm test` および `npm run build` がパスすること。
- `src/byos/` を変更するため、`npm run build` 後に `npx playwright test --project=blink`（対象範囲が明確な場合は該当 spec）がパスすること。
