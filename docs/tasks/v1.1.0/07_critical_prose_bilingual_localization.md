# Task 07: 重要文章の日英バイリンガル化

## 目的

免責事項・データストア注意事項・確認ダイアログおよび競合／移行確認モーダルの本文（リード用 `h3` を含む）を 2 言語辞書へ移行し、選択言語に応じて日英で切り替えられるようにする。

## 要件・仕様

- **免責事項・データストア注意事項の 2 言語化**
  - [disclaimer.ts](../../../src/domain/disclaimer.ts) の `DISCLAIMER_SECTIONS`、`STORAGE_LOCAL_NOTICES`、`STORAGE_REMOTE_NOTICES` を日英両対応のデータ構造へ移行し、[DisclaimerModal.tsx](../../../src/components/modal/DisclaimerModal.tsx) および [StorageSettingsModal.tsx](../../../src/components/modal/StorageSettingsModal.tsx) へ反映する。
- **確認・警告系モーダル本文の 2 言語化**
  - [PublicConfigConflictModal.tsx](../../../src/components/modal/PublicConfigConflictModal.tsx)、[RemoteMigrationModal.tsx](../../../src/components/modal/RemoteMigrationModal.tsx)、[StartupTimeoutModal.tsx](../../../src/components/modal/StartupTimeoutModal.tsx)、[StorageSettingsModal.tsx](../../../src/components/modal/StorageSettingsModal.tsx)（バックアップ確認・S3 注意点）、および [ConfirmDialog.tsx](../../../src/components/modal/ConfirmDialog.tsx) 呼び出し元の説明文（リード用 `h3` と本文 `p`）を日英両対応へ移行する。
  - 1 つのモーダル内で枠組み（ヘッダ・ボタン・`aria-label`）が英語、文章ブロック（`h3` + `p`）が日本語となる混在は設計仕様として維持する。
- **日本語文章内の概念名表記ルール整備**
  - 日本語テキスト内で `Card`, `Workspace`, `Tag`, `Deck`, `Chain`, `BYOS` 等の概念名を英語のまま扱う表記ルールを [AGENTS.md](../../../AGENTS.md) または [design_spec.md](../../design_spec.md) へ明記し、既存文章内の「付箋」「ノート」「ワークスペース」「タグ」「デッキ」「連結」等も UI に合わせて英語表記へ統一する。
- **Task 08 との切り分け**
  - 本タスクでは既存の [StorageSettingsModal.tsx](../../../src/components/modal/StorageSettingsModal.tsx) 内 `S3NoticeModal` の文言を 2 言語化するに留め、保存時確認ダイアログ化および UI 変更は次タスク（Task 08）で行う。
- **テスト整備**
  - 辞書ヘルパーの単体テストおよび `e2e/` での JP/EN 切り替え表示テストを追加する。

## 完了条件

- 免責事項・データストア注意事項・確認ダイアログ群の文章が、言語切り替えに応じて日英双方で正しく表示されること。
- 概念名表記ルールが文書化され、日本語訳文内の表記が統一されていること。
- `npm test`、E2E テスト、および `npm run build` がパスすること。
