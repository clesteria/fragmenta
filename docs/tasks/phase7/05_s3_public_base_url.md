# Task 05: S3 互換プロバイダの公開閲覧用ベース URL（R2.dev / CDN 経由匿名アクセス）対応

## 目的

Cloudflare R2 の公開 URL（`pub-*.r2.dev` / Custom Domain）や CloudFront 等の CDN 経由で S3 互換ストレージのデータを匿名公開閲覧できるよう、バケット名を含めない公開閲覧用ベース URL の設定を追加する。

## 要件・仕様

- **`ByosConfig` の拡張**
  - `s3PublicUrl: string` を追加し、`saveByosConfig` / `loadByosConfig` で末尾スラッシュを正規化して保持する。
  - 公開配信ビルド向けに環境変数 `VITE_BYOS_S3_PUBLIC_URL` からの初期値読み込みに対応する。
- **`S3StorageProvider` の URL 構築分岐**
  - `hasS3Credentials(config)` が `false`（キー未設定・公開閲覧モード）かつ `s3PublicUrl` が設定されている場合、匿名 `GET`（`pullRawFile` / `pull` / `pullBinaryFile`）では `s3Endpoint` + `s3Bucket` ではなく `s3PublicUrl` をベースに **バケット名を含めないパス**（`${s3PublicUrl}/${prefix}/${filePath}`）でアクセスする。
  - クレデンシャルが設定されている場合（編集可能モード）は従来通り `s3Endpoint` + `s3Bucket` + SigV4 署名を使用する。
- **`SettingsModal` の UI 追加**
  - S3 互換フォームに「公開閲覧用 URL（任意・R2.dev / CDN 用）」の入力欄を追加し、`isStorageDirty`・保存処理に組み込む。

## エッジケース・制約

- `s3PublicUrl` が空の場合は従来通り `s3Endpoint` + `s3Bucket` で匿名 `GET` を行う（AWS S3 の標準 Public Read バケットとの互換性を維持）。
- `s3Prefix` が設定されている場合は、`s3PublicUrl` 配下にも同じ `s3Prefix` を付与して整合させること。
- R2 / CDN 側でも `GET / HEAD`、`If-None-Match`、`Access-Control-Expose-Headers: ETag` の CORS 設定が必要である点は既存注意事項と整合させること。

## 完了条件

- `s3PublicUrl` 指定時の匿名 `GET` でバケット名なしの公開 URL が生成され、キー設定時は `s3Endpoint` 側へ SigV4 署名リクエストが送られることを単体テストで検証できること。
- 既存テストおよびビルドがすべてパスすること。
