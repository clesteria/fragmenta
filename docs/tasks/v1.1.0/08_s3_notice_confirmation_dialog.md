# Task 08: S3 設定注意点の保存時確認ダイアログ化

## 目的

[StorageSettingsModal.tsx](../../../src/components/modal/StorageSettingsModal.tsx) の S3 互換ストレージ注意点（CORS・最小権限・Public Read）を、フォーム内リンクからの任意閲覧から保存時の必須確認ダイアログへ変更し、他の確認ダイアログと統一された見た目・フローで確実に承諾を得られるようにする。

## 要件・仕様

- **確認ダイアログ化と見た目の統一**
  - S3 フォーム内の `View CORS & permission notes` リンクおよび閲覧専用の `S3NoticeModal`（黄色警告ボックス構成）を削除する。
  - 他の確認ダイアログ（`ConfirmDialog` / `ModalOverlay` + `DialogShell`）を踏襲した標準レイアウト（`text-th-text` のリード `h3` と `text-th-text-muted` の本文、`Cancel` / `Confirm` ボタン構成）で実装し、日英バイリンガル辞書に対応する。
- **表示トリガーと既存確認フローとの順序**
  - 既読フラグ等の永続状態は持たせず、S3 ストレージ設定の保存時に毎回確認ダイアログを表示する。
  - 保存先切り替え確認（`pendingSwitchAction`）と重複する場合は **S3 注意点確認ダイアログを先に表示** し、承諾（`Confirm`）後に保存先切り替え確認（必要な場合）または保存処理へ進む。
- **テスト整備**
  - S3 設定保存時の確認ダイアログ表示、Cancel 時の中断、Confirm 後の保存／切り替え確認遷移を検証するテストを更新・追加する。

## 完了条件

- S3 設定保存時に毎回確認ダイアログが表示され、Cancel で中断・Confirm で保存（または切り替え確認へ遷移）できること。
- 既存の `View CORS & permission notes` リンクおよび黄色ボックスの専用モーダルが削除され、他ダイアログと統一された見た目・日英切り替えに対応していること。
- `npm test`、E2E テスト、および `npm run build` がパスすること。
