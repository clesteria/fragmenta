# Task 03: リポジトリ ZIP バックアップの廃止とワークスペース単位エクスポートへの整理

## 目的

`jszip` を用いた全リポジトリ ZIP のインポート・エクスポートを廃止し、ブラウザ標準 API を用いたワークスペース単位の `.json.gz` エクスポート／インポートへ整理する。

## 要件・仕様

- **ZIP バックアップの廃止**
  - `package.json` の `jszip` 依存、および `src/repositories/dataTransfer.ts`、`src/domain/export.ts`、`src/domain/importData.ts` 等の ZIP エクスポート／インポート処理（過去 ZIP の読み込み互換含む）を削除する。
- **`.json.gz` 形式への一本化**
  - ブラウザ標準の `CompressionStream('gzip')` / `DecompressionStream('gzip')` を用いて、ワークスペース単体の `.json.gz` エクスポートおよびインポートを実装する。
  - エクスポートする JSON は `version: 3` とし、`workspace` メタ情報には表示・識別情報のみを含め、接続設定・認証情報（`byosConfig`）や `updatedAt`・`syncFilePath` は含めない。
- **全ワークスペースエクスポート**
  - ワークスペース管理モーダルに「全ワークスペースエクスポート」を配置し、各ワークスペースの `.json.gz` ファイルを連続ダウンロードする形で一括バックアップに対応する（一括インポートは設けない）。

## 完了条件

- `jszip` が依存関係から削除されていること。
- 単体ワークスペースの `.json.gz` エクスポート／インポート、および全ワークスペースの連続エクスポートが正常に動作すること。
- `npm test` および `npm run build` がパスすること。
