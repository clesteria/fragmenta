# 既存リモート Workspace 接続フォームの入力項目整理とリモートメタ優先

- **想定区分（目安）**: PATCH

## 概要

既存リモート Workspace へ接続する際、ローカル側で入力した `Workspace name`・`Icon`・`Display & read-only settings` が既存メタデータを上書きし得る問題を解消し、接続時の入力を `Storage` と `Target Workspace ID` に絞る。

## 現状と課題

- `src/stores/byosAuthStore.ts` の `finalizeExistingRemoteConnect` では、`checkResult.data.workspace` の既存設定を参照せず、接続フォームで入力した `draft.name` / `draft.icon` / `draft.showNoteDate` / `draft.noteDateFormat` / `draft.focusNoteDateFormat` / `draft.readOnlySortBy` を `options.onCreateWorkspace(...)` に渡している。
- 接続直後にリモートを上書きはしないが、その後ローカルで編集・同期した際に意図せず既存のリモートメタデータを書き換える可能性がある。
- 既存のデータストアへ接続する用途に対して、作成時の表示設定や名前・アイコンまで事前入力させるフローは冗長で誤操作につながりやすい。

## 対応方針

- 既存リモートへ接続するモードのフォーム入力を `Storage`（接続先・認証情報）と `Target Workspace ID` のみに整理する。
- 接続成功時はリモート側の `workspace` メタデータ（名前・アイコン・表示／閲覧専用設定）を優先してローカル Workspace を作成し、未存在の場合のみデフォルト値を使う（変更したい場合は接続後に編集する）。
- リモートに対象 Workspace が存在せず新規作成へ分岐するケース（`createNewOnMissingRemoteConnect`）の扱い（デフォルト名で作成後に設定画面へ案内する等）も合わせて整理する。
- `src/stores/byosAuthStore.test.ts` に、既存リモート接続時にリモート側メタデータが採用される検証テストを追加する。
