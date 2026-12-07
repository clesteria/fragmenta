# Task 01: データモデルの不変条件と参照整合・孤立画像クリーンアップ

## 目的

永続化層（IndexedDB のスナップショット・画像 Blob・`localStorage` 設定）およびエクスポート／インポートデータ間で、ノート・連結・タグ・デッキ・画像・ワークスペースの参照整合とデータ不変条件を単一仕様へ集約し、孤立参照や孤立データの残留を防ぐ。

## 要件・仕様

- **データ不変条件と正規化ロジックの集約**
  - [src/domain/](../../../../src/domain/) にノート・連結・タグ・デッキ・画像・ワークスペースの不変条件（必須フィールド・ID 形式・日付形式・参照整合）と正規化関数を集約する。
  - スキーマバージョン管理（`schemaVersion` 等）は現状維持とし、フィールド単位の後方互換フォールバックを継続する。
- **不正データの補正方針（インポート時と既存データ読込時の使い分け）**
  - **フォールバック**: 不正なノート色（`color`）は既定色へフォールバックする。
  - **自動削除**: 存在しないノート ID を指す `next_note_ids` や不正なタグ要素は除去する。
  - **警告・エラー（境界ごとの扱い）**:
    - 自己参照・循環参照および不正な日付文字列について、インポート時（[src/domain/importData.ts](../../../../src/domain/importData.ts)）はバリデーションエラーとして拒否する。
    - 既存の IndexedDB / `localStorage` 読込時（[src/storage/snapshotStore.ts](../../../../src/storage/snapshotStore.ts)、[src/repositories/localNoteRepository.ts](../../../../src/repositories/localNoteRepository.ts)、[src/repositories/byosNoteRepository.ts](../../../../src/repositories/byosNoteRepository.ts)）はアプリ起動不能を防ぐため、自己参照・循環参照の除去および日付フォールバック（片方が有効な ISO 日付なら引き継ぎ、両方不正な場合のみ現在時刻 `new Date().toISOString()` を設定）で救済し、警告通知を行う。
- **孤立画像 Blob（[src/storage/imageStore.ts](../../../../src/storage/imageStore.ts)）の回収と保護**
  - ノート削除時およびノートからの画像削除時に、どのノート・保護対象からも参照されなくなったローカル画像 Blob を即座に削除する。
  - [src/repositories/protectedImages.ts](../../../../src/repositories/protectedImages.ts) の `getProtectedImageIds` を用いて他ワークスペースや未同期スナップショットの画像を保護しつつ、起動時・インポート時などの適切なタイミングで孤立画像 Blob のガベージコレクションを実行する。
- **ワークスペース削除時の付随データ掃除**
  - ワークスペース削除時に、紐づくスナップショット・画像参照だけでなく、`localStorage` 上のデッキ・フィルタ・ソートスコープ・表示設定も即座に削除する。
- **単体テスト・設計書同期**
  - 正規化・不変条件・孤立画像回収・ワークスペース削除掃除の単体テストを整備し、[docs/design_spec.md](../../../../docs/design_spec.md) へ反映する。

## 完了条件

- インポート時と既存ストレージ読込時の不正データ処理が仕様通りに統一され、単体テストで検証されていること。
- ノート／画像／ワークスペース削除時および定期クリーンアップ時に孤立画像 Blob・残留設定が残らないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
