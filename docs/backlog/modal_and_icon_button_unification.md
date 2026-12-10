# モーダル共通 UI とアイコンボタンの統一

- **想定区分（目安）**: PATCH

## 概要

モーダルヘッダの余白・見出しサイズ・閉じる導線を共通コンポーネントへ束ねるとともに、各所に散在している「アイコンのみのボタン」を [IconButton.tsx](../../src/components/ui/IconButton.tsx) へ統一する。

> [!NOTE]
> 色トークンや直書き半透明色の横断整理は [tailwind_token_and_utility_cleanup.md](./tailwind_token_and_utility_cleanup.md)、`NoteWriteModal` 固有の導線整理・旧名リネームは [note_write_modal_cleanup.md](./note_write_modal_cleanup.md) として切り分けている。

## 現状と課題

- [DialogShell.tsx](../../src/components/ui/DialogShell.tsx) は外枠コンテナのみを共通化しており、ヘッダ部は各モーダルに個別記述されているため、以下の不統一が生じている：
  - [WorkspaceModal.tsx](../../src/components/modal/WorkspaceModal.tsx) のヘッダだけ余白が `px-5 py-4`・見出しが `text-base`（他モーダルは `px-5 py-3.5`・`text-sm`）で、右上の「新規作成」ボタンもアイコンのみではなく文字付き `<button>` になっている。
  - [ShortcutHelpModal.tsx](../../src/components/modal/ShortcutHelpModal.tsx) は `DialogShell` を使わず自前枠で組まれており、同じ閲覧系モーダル（[AboutModal.tsx](../../src/components/modal/AboutModal.tsx)・[DisclaimerModal.tsx](../../src/components/modal/DisclaimerModal.tsx)）にあるヘッダ右上の `IconButton`（`X`）がない。
- 以下のアイコンのみボタンが `IconButton` ではなく生の `<button>` で実装されており、ホバー背景や押下スケール（`active:scale-95`）の挙動が揃っていない：
  - [WorkspaceModal.tsx](../../src/components/modal/WorkspaceModal.tsx) 行内の編集（`Pencil`）・削除（`Trash2`）
  - [SidebarDeckSection.tsx](../../src/components/layout/SidebarDeckSection.tsx) の新規作成（`Plus`）
  - [SidebarTagList.tsx](../../src/components/layout/SidebarTagList.tsx) のタグ整理（`ListChecks`）

## 対応方針

- **モーダルヘッダ共通コンポーネント（`ModalHeader` 等）の導入**:
  - 余白（`px-5 py-3.5`）・境界線・見出しスタイル（`text-sm font-bold text-th-text`）・タイトル横アイコン・閉じるボタンを共通化し、副題や補助アクションなどモーダルごとの差分を Props で渡せるようにする。
  - [WorkspaceModal.tsx](../../src/components/modal/WorkspaceModal.tsx) のヘッダ余白・見出しサイズを統一し、「新規作成」ボタンを `variant="primary"` の `IconButton`（`Plus` アイコンのみ、`title` / `aria-label` 付き）へ変更する。
  - [ShortcutHelpModal.tsx](../../src/components/modal/ShortcutHelpModal.tsx) を `DialogShell` + 共通ヘッダ構成へ揃え、ヘッダ右上に閉じる `IconButton` を配置する。
- **`IconButton` の拡張と置き換え**:
  - [IconButton.tsx](../../src/components/ui/IconButton.tsx) にサイズバリアントやトグル時の選択状態（`active`）等を追加し、`WorkspaceModal` 行内・`SidebarDeckSection`・`SidebarTagList` の生 `<button>` を置き換える。
- **検証**:
  - 単体テスト・E2E テスト（「ワークスペースの管理」モーダルの新規作成ボタン等）でセレクタや操作への影響を確認・追従し、`npm test` / `npm run lint` / `npm run build` をパスさせる。
