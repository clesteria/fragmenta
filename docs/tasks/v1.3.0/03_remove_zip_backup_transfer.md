# Task 03: リポジトリ ZIP バックアップの廃止とワークスペース単位エクスポートへの整理

## 目的

`jszip` を用いた全リポジトリ ZIP のインポート・エクスポートを廃止し、ブラウザ標準 API を用いたワークスペース単位の `.json.gz` エクスポート／インポートへ整理する。

## 要件・仕様

- **ZIP バックアップの廃止**
  - `package.json` の `jszip` 依存、および `src/domain/export.ts`、`src/domain/importData.ts`、`src/repositories/dataTransfer.ts`、`ImportConfirmModal.tsx` 等の ZIP エクスポート／インポート処理（過去 ZIP の読み込み互換・複数ワークスペース一括インポート分岐含む）を削除する。
  - `TopActionBar.tsx` の Export / Import UI を単体 `.json.gz` エクスポート（ボタン 1 つ）および `.json.gz` インポートへ整理する。
  - `PublicConfigConflictModal.tsx` の退避エクスポート（`onExportBackupZip`）を全ワークスペース `.json.gz` エクスポートへ差し替え、文言も ZIP から `.json.gz` へ更新する。
- **`.json.gz` 形式への一本化**
  - ブラウザ標準の `CompressionStream('gzip')` / `DecompressionStream('gzip')` を用いて、ワークスペース単体の `.json.gz` エクスポートおよびインポートを実装する。
  - エクスポートする JSON は `version: 3` とし、`workspace` メタ情報には表示・識別情報のみを含め、接続設定・認証情報（`byosConfig`）や `updatedAt`・`syncFilePath` は含めない。
- **全ワークスペースエクスポート**
  - ワークスペース管理モーダルに「全ワークスペースエクスポート」を配置し、`SnapshotStore` / `ImageStore` から非アクティブを含む各ワークスペースのデータを収集して `.json.gz` ファイルを順次ダウンロードする形で一括バックアップに対応する（ブラウザの連続ダウンロード抑止を避けるため短い待機を挟む。一括インポートは設けない）。
- **テスト更新**
  - 単体テスト（`export.test.ts`、`importData.test.ts`、`dataTransfer.test.ts`）および E2E テスト（`e2e/import-export.spec.ts` 等）を `.json.gz` 仕様へ更新する。

## 完了条件

- `jszip` が依存関係から削除されていること。
- 単体ワークスペースの `.json.gz` エクスポート／インポート、および全ワークスペースの連続エクスポートが正常に動作すること。
- `npm test` および `npm run build` がパスすること。
