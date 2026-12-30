# Workspace 追加・接続・リモート設定のモーダル分離と既存リモート接続の整理

- **想定区分（目安）**: PATCH

> [!NOTE]
> [workspace_auth_and_modal_state.md](./workspace_auth_and_modal_state.md) と同じ領域（Workspace 管理モーダル・認証・リモート接続状態）を扱うため、同一バージョン・同一タイミングで実施する想定。

## 概要

既存リモート Workspace 接続時にローカル入力値で既存メタデータを上書きし得る問題を構造的に解消するため、Workspace の「追加（ローカルのみ）」と「接続（既存リモートのみ）」を導線・モーダル単位で分離し、基本設定とリモート設定のモーダル構成も整理する。

## 現状と課題

- `src/components/modal/WorkspaceEditModal.tsx`（725 行）に、Workspace 基本情報（名前・ID・アイコン・日付表示・閲覧専用ソート）と BYOS / リモート設定（`ByosConfigSection`・`S3NoticeConfirmDialog`・接続・OAuth ログイン／ログアウト）が同居している。
- `src/stores/byosAuthStore.ts` の `finalizeExistingRemoteConnect` では、`checkResult.data.workspace` の既存設定を参照せず、接続フォームで入力した `draft.name` / `draft.icon` / `draft.showNoteDate` / `draft.noteDateFormat` / `draft.focusNoteDateFormat` / `draft.readOnlySortBy` を `options.onCreateWorkspace(...)` に渡している。
- 接続直後にリモートを上書きはしないが、その後ローカルで編集・同期した際に意図せず既存のリモートメタデータを書き換える可能性がある。
- 既存データストアへ接続する用途に対して、作成時の表示設定や名前・アイコンまで事前入力させるフローは冗長で誤操作につながりやすい。

## 対応方針

### 決定済み事項

- **追加と接続の導線分離**:
  - `WorkspaceModal` ヘッダで「追加」と「接続」のボタンを分ける。
  - 「追加」はローカル Workspace の新規作成のみ、「接続」は既存リモート Workspace への接続のみ（入力は `Storage` と `Target Workspace ID` のみ）を扱う。
  - ローカル Workspace からリモート Workspace への昇格は、作成後にリモート設定から変更する。
- **モーダル構成の 2 系統分離**:
  - 基本モーダル（追加・Workspace 設定変更を共有）と、リモートモーダル（接続・昇格・BYOS/認証設定を共有）の 2 系統に分離する。
  - 基本モーダルとリモートモーダルはお互いに行き来できないようにし、モーダル階層を最大 2 層（一覧 → 基本 または 一覧 → リモート）に固定する。
- **一覧行のアクション UI**:
  - 一覧の各行にアイコンボタンを並べるのではなく、メニューボタンを設置し、そこからプルダウンメニューを表示して各操作（基本設定・リモート設定・ID コピー・削除等）を呼び出す構成にする。
  - メニュー開閉時の Esc キー処理が `WorkspaceModal` の `useModalEscape` と競合しないようにし、一覧のスクロール領域でメニューがクリップされないよう配慮する。
- **`directEditOnly` 経路の整理**:
  - `directEditOnly` / `initialEditWorkspaceId` の呼び出し経路（`src/App.tsx`、`src/hooks/useWorkspaceOverlayFlows.ts` 等）を事前に洗い出し、それぞれ必要とするモーダル（基本 または リモート）に直接結びつける。
- **接続時のメタデータ優先**:
  - 接続成功時はリモート側の `workspace` メタデータ（名前・アイコン・表示／閲覧専用設定）を優先してローカル Workspace を作成し、未存在の場合のみデフォルト値を使う（変更したい場合は接続後に編集する）。
- **`S3NoticeConfirmDialog` の Tauri 向け文言調整**:
  - `src/components/modal/ByosConfigFields.tsx` の `S3NoticeConfirmDialog` について、1 項目目（CORS 設定が必要）および 2 項目目（キーはブラウザ内に保持される）を、Tauri ビルド（Rust の `http_request` 経由で CORS 不要、キーはローカルの `credentials.json` 保存）の実態に合わせて `import.meta.env.VITE_TAURI === 'true'` 分岐で調整する。
- **テスト**:
  - `src/stores/byosAuthStore.test.ts` に、既存リモート接続時にリモート側メタデータが採用される検証テストを追加する。

### 着手前に詰める事項

- リモートに対象 `Target Workspace ID` が存在しないケース（`missing` / `createNewOnMissingRemoteConnect`）の扱い（エラーで中断するか、確認ダイアログで新規作成へ分岐するか）。
