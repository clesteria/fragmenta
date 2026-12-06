# データモデルの不変条件と参照整合・互換性の確立

## 概要

永続化層（IndexedDB のスナップショット・画像 Blob・ローカル設定）および外部出力（BYOS リモート JSON・エクスポート ZIP/JSON）の間で、ノート・連結・デッキ・画像・ワークスペースの参照関係とスキーマ互換性に矛盾が生じない状態を維持する。

## 現状と課題

- ノート削除・連結解除・ワークスペース削除・インポート復元などの操作を経た際、データ間に参照不整合（存在しない `next_note_ids` の残存、どのノートからも参照されない画像 Blob の `imageStore` 残留、削除済みワークスペースに紐づく設定・ソートスコープの残留）が発生し得る境界が横断的に検証されていない。
- [src/domain/importData.ts](../../src/domain/importData.ts)・[src/storage/snapshotStore.ts](../../src/storage/snapshotStore.ts)・[src/repositories/localNoteRepository.ts](../../src/repositories/localNoteRepository.ts)・[src/repositories/byosNoteRepository.ts](../../src/repositories/byosNoteRepository.ts) に跨るデータ正規化と後方互換マイグレーションの仕様が各モジュールに分散しており、許容される入力状態と補正後の不変条件が単一仕様として整理されていない。

## 対応方針

- ノート・連結・タグ・デッキ・画像・ワークスペースそれぞれについて「システムが保持すべき不変条件（参照整合・必須フィールド・ID 形式・日付形式）」を定義し、[src/domain/](../../src/domain/) の正規化・検証ロジックへ集約する。
- インポート・マイグレーション・削除処理において、孤立参照や孤立画像 Blob が残らないクリーンアップ経路と単体テストを整備する。
