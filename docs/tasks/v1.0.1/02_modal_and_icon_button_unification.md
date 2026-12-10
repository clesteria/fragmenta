# Task 02: モーダル共通 UI とアイコンボタンの統一

## 目的

モーダルヘッダの余白・見出しサイズ・閉じる導線を共通コンポーネントへ束ねるとともに、各所に散在している「アイコンのみのボタン」を [IconButton.tsx](../../../src/components/ui/IconButton.tsx) へ統一し、UI の一貫性と保守性を高める。

> [!NOTE]
> 色トークンや直書き半透明色の横断整理は [01_tailwind_token_and_utility_cleanup.md](./01_tailwind_token_and_utility_cleanup.md)、`NoteWriteModal` 固有の導線整理・旧名リネームは [03_note_write_modal_cleanup.md](./03_note_write_modal_cleanup.md) として切り分けている。

## 要件・仕様

- **モーダルヘッダ共通コンポーネント（`ModalHeader` 等）の導入**
  - [DialogShell.tsx](../../../src/components/ui/DialogShell.tsx) に合わせて共通のヘッダコンポーネントを用意し、余白（`px-5 py-3.5`）・境界線・見出しスタイル（`text-sm font-bold text-th-text`）・タイトル横アイコン・閉じるボタンを共通化した上で、副題や補助アクションなどモーダルごとの差分を Props で受け取れるようにする。
  - [WorkspaceModal.tsx](../../../src/components/modal/WorkspaceModal.tsx) のヘッダ余白・見出しサイズを他モーダルに揃え、「新規作成」ボタンを `variant="primary"` の `IconButton`（`Plus` アイコンのみ、`title` / `aria-label` 付き）へ変更する。
  - [ShortcutHelpModal.tsx](../../../src/components/modal/ShortcutHelpModal.tsx) を `DialogShell` + 共通ヘッダ構成へ揃え、ヘッダ右上に閉じる `IconButton`（`X`）を配置する。
  - その他、同構成の既存モーダル（`DisclaimerModal` / `AboutModal` / `StorageSettingsModal` / `NoteSortOrderModal` 等）についても、実用上支障のない範囲で共通ヘッダへ統一する。
- **`IconButton` の拡張と置き換え**
  - [IconButton.tsx](../../../src/components/ui/IconButton.tsx) にコンパクトサイズバリアント（`size="sm"` 等、`p-1` 相当）および `variant="default"` を含むトグル時の選択状態（`active` 時のアクセント色適用等）を追加する。
  - [WorkspaceModal.tsx](../../../src/components/modal/WorkspaceModal.tsx)（行内の編集 `Pencil`・削除 `Trash2`）、[SidebarDeckSection.tsx](../../../src/components/layout/SidebarDeckSection.tsx)（新規作成 `Plus`）、[SidebarTagList.tsx](../../../src/components/layout/SidebarTagList.tsx)（タグ整理 `ListChecks`）の生 `<button>` を `IconButton` へ置き換える。

## 完了条件

- 対象モーダルのヘッダ余白・見出しサイズ・閉じる操作が統一され、「ワークスペースの管理」の「新規作成」ボタンがアイコンのみの `IconButton` になっていること。
- 対象箇所のアイコンのみボタンが `IconButton` へ統一され、ホバー・押下表現が揃っていること。
- 関連する単体・E2E テストが追従し、`npm test`、`npm run lint`、および `npm run build` がパスすること。
