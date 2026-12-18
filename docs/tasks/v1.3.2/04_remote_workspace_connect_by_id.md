# Task 04: 既存リモート Workspace への ID 指定接続フロー追加

## 目的

別端末等から既存のリモートストレージ（GitLab / S3 互換）上の Workspace データへ直接アクセスできるよう、Workspace 追加（`WorkspaceEditModal.tsx`）側から対象 Workspace ID を指定して接続できる導線を追加する。

## 要件・仕様

- **Workspace ID バリデーションと既存データとの統一**
  - `validateWorkspaceId`（`src/domain/workspace.ts`）の形式仕様を **1〜12 文字の小文字英数字（`^[0-9a-z]{1,12}$`）＋予約語排除** へ統一し、接続先 ID 入力欄・`VITE_PUBLIC_WORKSPACE_ID`・インポート検証のすべてで同じ基準を適用する。
  - サンプルデータ（`src/repositories/sampleWorkspaces.ts` 等）および単体・E2E テスト内のワークスペース ID も上記形式（1〜12 文字小文字英数字）へ揃える。
  - ローカル `workspaces()` に同 ID がすでに存在する場合は登録を止め、使用中の既存ワークスペース名を示して一覧からの削除・切り替えを案内するエラーを表示する。
- **Workspace 追加時の ID 指定接続フローと認証順序**
  - `src/components/modal/WorkspaceEditModal.tsx` で、リモート連携選択時に接続対象の既存 Workspace ID を指定できるようにする（空欄時は従来どおり新規作成として `generateWorkspaceId()` でランダム 12 文字 ID を自動採番）。
  - 入力された ID に対して `validateWorkspaceId` による形式・重複チェックを実施した上で、接続先・認証確立後に `<id>/notes.json` の存在確認（`pullRawFile` 等）を行う。
  - GitLab OAuth PKCE 等でリダイレクト認証を挟む場合は、未認証時は仮接続状態（`sessionStorage` 等）を保持してリダイレクトし、コールバック後に存在確認を行って確定時のみ `workspacesStore` へ本登録する（有効セッションが既にある場合はモーダル内で即時確認する）。
  - エラー表示には外部レスポンスや認証情報を含めないよう既存のサニタイズを通し、取得したリモートデータも既存のスキーマ検証を通す。
- **存在確認結果に応じた分岐**
  - **一致するリモートデータが存在する場合**: その ID の Workspace としてローカルへ登録し、リモートデータを読み込んでそのまま接続する（ローカル作成データの強制アップロードは行わない）。
  - **一致するリモートデータが存在しない場合**: 確認ダイアログを表示し、以下の 2 択を選ばせる。
    1. **キャンセル**: Workspace 作成・接続を中止して元の画面（または入力修正）に戻る。
    2. **新しい Workspace として作成する**（`Create new workspace` 等、意図が明確な表現）: 入力された ID は破棄し、`generateWorkspaceId()` で採番したランダム 12 文字 ID を使って新しい Workspace 用フォルダを作成し、初期データ扱い（ローカルデータ移行／空で開始）の確認ダイアログへ繋ぐ。
- **入力 ID の扱いとテスト・設計書同期**
  - 既存設計との一貫性を保つため、リモート未存在時に入力 ID のまま新規フォルダを作成しない方針を基本とする（固定 ID 作成を許容する明確な要件が出ない限りランダム 12 文字 ID に統一する）。
  - `src/stores/workspacesStore.ts` / `src/stores/byosAuthStore.ts` まわりの単体テストおよび `docs/design_spec.md` の記載を併せて更新する。

## 完了条件

- リモート連携追加時に既存 Workspace ID を指定して接続でき、存在しない場合は確認ダイアログからキャンセルまたは新規ランダム ID 作成へ分岐できること。
- 関連する単体テストが追加・更新されていること。
- `npm test` および `npm run build` がパスすること。
