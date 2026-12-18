# Task 04: 既存リモート Workspace への ID 指定接続フロー追加

## 目的

別端末等から既存のリモートストレージ（GitLab / S3 互換）上の Workspace データへ直接アクセスできるよう、Workspace 追加（`WorkspaceEditModal.tsx`）側から対象 Workspace ID を指定して接続できる導線を追加する。

## 要件・仕様

- **Workspace 追加時の ID 指定接続フロー**
  - `src/components/modal/WorkspaceEditModal.tsx` で、リモート連携選択時に接続対象の既存 Workspace ID を指定できるようにする（空欄時は従来どおり新規作成として `generateWorkspaceId()` でランダム 12 文字 ID を自動採番）。
  - 入力された ID に対して接続先・認証確立後に `<id>/notes.json` の存在確認（`pullRawFile` 等）を行う。
- **存在確認結果に応じた分岐**
  - **一致するリモートデータが存在する場合**: その ID の Workspace としてローカルへ登録し、リモートデータを読み込んでそのまま接続する（ローカル作成データの強制アップロードは行わない）。
  - **一致するリモートデータが存在しない場合**: 確認ダイアログを表示し、以下の 2 択を選ばせる。
    1. **キャンセル**: Workspace 作成・接続を中止して元の画面（または入力修正）に戻る。
    2. **新しい Workspace として作成する**（`Create new workspace` 等、意図が明確な表現）: 入力された ID は破棄し、`generateWorkspaceId()` で採番したランダム 12 文字 ID を使って新しい Workspace 用フォルダを作成する。
- **入力 ID の扱いとテスト・設計書同期**
  - 既存設計との一貫性を保つため、リモート未存在時に入力 ID のまま新規フォルダを作成しない方針を基本とする（固定 ID 作成を許容する明確な要件が出ない限りランダム 12 文字 ID に統一する）。
  - `src/stores/workspacesStore.ts` / `src/stores/byosAuthStore.ts` まわりの単体テストおよび `docs/design_spec.md` の記載を併せて更新する。

## 完了条件

- リモート連携追加時に既存 Workspace ID を指定して接続でき、存在しない場合は確認ダイアログからキャンセルまたは新規ランダム ID 作成へ分岐できること。
- 関連する単体テストが追加・更新されていること。
- `npm test` および `npm run build` がパスすること。
