# 既存リモート Workspace への ID 指定接続フロー追加

- **想定区分（目安）**: MINOR

## 概要

別端末等から既存のリモートストレージ（GitLab / S3 互換）上の Workspace データへ直接アクセスできるよう、Workspace 追加（`WorkspaceEditModal`）側から対象 Workspace ID を指定して接続できる導線を追加する。

## 現状と課題

- 現在の [WorkspaceEditModal.tsx](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/components/modal/WorkspaceEditModal.tsx) には Workspace ID の入力欄がなく、新規作成時は常に `generateWorkspaceId()`（[workspace.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/domain/workspace.ts)）でランダム 12 文字の ID が採番される。
- [remoteStorage.ts](file:///Users/kita/ghq/github.com/clesteria/fragmenta/src/byos/remoteStorage.ts) にもリモート上の `<id>/notes.json` 一覧を走査・取得する処理がないため、元端末で `'default'` 以外のランダム ID として保存したリモート Workspace を、別端末の通常 UI（新規作成・編集）から直接指定して接続することができない。
- 現在は公開設定（`VITE_PUBLIC_WORKSPACE_ID`）を使うか、`.json.gz` のエクスポート／インポートを経由する必要がある。

## 対応方針

- **Workspace 追加時の ID 指定接続フロー**:
  - Workspace 新規作成モーダル（リモート連携選択時、または接続用入力欄として）で、接続対象の既存 Workspace ID を指定できるようにする（空欄時は従来どおり新規作成としてランダム 12 文字 ID を自動採番）。
  - 入力された ID に対して接続先・認証確立後に `<id>/notes.json` の存在確認（`pullRawFile` 等）を行う。
- **存在確認結果に応じた分岐**:
  - **一致するリモートデータが存在する場合**: その ID の Workspace としてローカルへ登録し、リモートデータを読み込んでそのまま接続する（ローカル作成データの強制アップロードは行わない）。
  - **一致するリモートデータが存在しない場合**: 確認ダイアログを表示し、以下の 2 択を選ばせる。
    1. **キャンセル**: Workspace 作成・接続を中止して元の画面（または入力修正）に戻る。
    2. **新しい Workspace として作成する**（文言は「Create new workspace」等、意図が明確な表現に調整する）: 入力された ID は破棄し、通常の作成と同様に `generateWorkspaceId()` で採番したランダム 12 文字 ID を使って新しい Workspace 用フォルダを作成する。
- **入力 ID を新規作成へ流用しない理由と検討余地**:
  - 過去の整理で UI からの任意 Workspace ID 指定・変更機能を廃止しているため、リモート未存在時に入力 ID のまま新規フォルダを作成すると、実質的に任意 ID 指定作成が復活してしまう。新規作成時はランダム 12 文字 ID に統一することで既存設計との一貫性を保つ。
  - ただし、公開 URL（`?ws=<id>`）や `VITE_PUBLIC_WORKSPACE_ID` 用に可読な固定 ID を UI 上で作れること自体に明確な利点（ID 指定機能の再導入を許容する妥当性）を見出す場合は、入力 ID での作成を許容する設計も検討対象とする。
- **関連テスト・ドキュメントの更新**:
  - `src/stores/workspacesStore.ts` / `src/stores/byosAuthStore.ts` まわりの単体テストおよび `docs/design_spec.md` の記載を併せて更新する。
