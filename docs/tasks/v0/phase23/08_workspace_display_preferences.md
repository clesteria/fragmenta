# Task 08: ワークスペース単位のマイクロブログ表示・ソート設定

## 目的

Phase 20（[03_microblog_mode_build_config.md](../phase20/03_microblog_mode_build_config.md)）でビルド時環境変数（`VITE_SHOW_NOTE_DATE` / `VITE_NOTE_DATE_FORMAT` / `VITE_READONLY_SORT_BY`）として導入した日付表示・リードオンリー時標準ソート順の設定を、ワークスペース単位のメタデータ（`WorkspaceMeta`）としても保持・上書きできるようにする。

## 要件・仕様

- **`WorkspaceMeta` へのオプショナル設定追加とデータ互換性維持（[src/types/workspace.ts](../../../../src/types/workspace.ts), [src/domain/noteDate.ts](../../../../src/domain/noteDate.ts), [src/domain/export.ts](../../../../src/domain/export.ts)）**
  - `WorkspaceMeta`（`workspaces.json`）に日付表示フラグ・日付フォーマット・リードオンリー時標準ソート順のオプショナルフィールドを追加する。
  - 単一ワークスペース JSON / ZIP のエクスポート・インポート（`WorkspaceJsonExport`）および正規化処理に含める。
  - 既存の `VITE_*` 環境変数はアプリ全体のフォールバック（既定値）として維持し、ワークスペース側が未指定（`undefined`）の場合に `VITE_*` を参照する。
- **編集 UI と既存ソート設定との棲み分け（[src/components/modal/WorkspaceEditModal.tsx](../../../../src/components/modal/WorkspaceEditModal.tsx), [src/hooks/useViewPreferences.ts](../../../../src/hooks/useViewPreferences.ts)）**
  - `WorkspaceEditModal.tsx` 等からワークスペースごとの表示・ソート設定を切り替え・編集できるようにする（不正フォーマットを許容しない入力検証を含む）。
  - 認証後・ローカルモード時の端末ローカルソート設定（`localStorage`）と、ワークスペースメタデータの標準ソート順との優先順位・適用境界を明確にする。
- **単体テスト・ドキュメント同期**
  - ワークスペース設定の正規化・フォールバック・エクスポート／インポートに関する単体テストを追加する。
  - 必要に応じて [docs/design_spec.md](../../../design_spec.md) および [README.adoc](../../../../README.adoc) を更新する。

## 完了条件

- 同一インスタンス内でワークスペースごとに日付表示・フォーマット・リードオンリー時標準ソート順を切り替えられ、未指定時は `VITE_*` 既定値へフォールバックすること。
- ワークスペース単体 JSON / ZIP のエクスポート・インポートおよび BYOS 同期で設定が保持されること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
