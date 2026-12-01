# ワークスペース単位のマイクロブログ表示・ソート設定

## 概要

Phase 20（`docs/tasks/phase20/03_microblog_mode_build_config.md`）でビルド時環境変数（`VITE_SHOW_NOTE_DATE` / `VITE_NOTE_DATE_FORMAT` / `VITE_READONLY_SORT_BY`）として導入した日付表示・リードオンリー時標準ソート順の設定を、ワークスペース単位のメタデータ（`WorkspaceMeta`）としても保持・上書きできるようにする。

## 現状と課題

- 現状の `VITE_SHOW_NOTE_DATE`・`VITE_NOTE_DATE_FORMAT`・`VITE_READONLY_SORT_BY`（`src/domain/noteDate.ts` / `src/vite-env.d.ts`）はアプリ全体一律で適用されるため、同一インスタンス内で「日付を表示するマイクロブログ的ワークスペース」と「日付を表示しない従来の付箋ボード」を使い分けられない。
- `src/types/workspace.ts` の `WorkspaceMeta` や `src/domain/export.ts` の `WorkspaceJsonExport` には表示・ソート設定が含まれておらず、ワークスペース単体のエクスポート／インポートや BYOS 同期を行った際に、別環境へ表示意図（日付有無・フォーマット・標準並び順）を持ち運べない。

## 対応方針

- **`WorkspaceMeta` へのオプショナル設定追加とデータ互換性維持**:
  - `WorkspaceMeta`（`workspaces.json`）に日付表示フラグ・日付フォーマット・リードオンリー時標準ソート順のオプショナルフィールドを追加し、単一ワークスペース JSON / ZIP のエクスポート・インポートおよび正規化処理に含める。
  - 既存の `VITE_*` 環境変数はアプリ全体のフォールバック（既定値）として維持し、ワークスペース側が未指定（`undefined`）の場合に `VITE_*` を参照する。
- **編集 UI と既存ソート設定との棲み分け**:
  - `WorkspaceEditModal.tsx` 等からワークスペースごとの設定を切り替え・編集できるようにする（不正フォーマットや不正スキームに頼らない入力検証を含む）。
  - 認証後・ローカルモード時の端末ローカルソート設定（`localStorage`）と、ワークスペースメタデータの標準ソート順との優先順位・適用境界を明確にする。
