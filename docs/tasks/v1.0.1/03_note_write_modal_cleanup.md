# Task 03: NoteWriteModal の重複導線・フォーム配置整理と旧名リネーム

## 目的

[NoteWriteModal.tsx](../../../src/components/modal/NoteWriteModal.tsx) から一覧側と重複する操作導線を削ぎ落とし、メタデータ入力欄の配置統一と旧モーダル名（`NoteDetail*`）のまま残っているファイル・シンボル名の解消を行う。

> [!NOTE]
> モーダルヘッダの共通化は [02_modal_and_icon_button_unification.md](./02_modal_and_icon_button_unification.md) と連携して設計を揃える。

## 要件・仕様

- **重複操作導線の削除**
  - [NoteDetailHeader.tsx](../../../src/components/modal/NoteDetailHeader.tsx) 左上のピン留めトグルおよび関連 Props（`onTogglePin` 等）を削除する（ピン留め操作は一覧選択 UI・[SingleNoteActionFabs.tsx](../../../src/components/ui/SingleNoteActionFabs.tsx)・コンテキストメニュー・フォーカスビューへ集約）。
  - [NoteLinksSection.tsx](../../../src/components/modal/NoteLinksSection.tsx) の「連結先作成」ボタンおよび関連コールバック（`attemptCreateNextNote` / `onCreateNextNote` 等）を削除し、連結セクションは既存付箋の検索・追加・解除に絞る（あわせて [NoteBodyEditor.tsx](../../../src/components/modal/NoteBodyEditor.tsx) の文字数超過通知から連結先作成の案内文言を削除する）。
- **モーダル外枠・ヘッダの統一と幅調整**
  - PC 時の `NoteWriteModal` の最大幅を `max-w-3xl` から `max-w-2xl`（約 8 割）へ縮小する。
  - モーダル外枠（[DialogShell.tsx](../../../src/components/ui/DialogShell.tsx) 準拠の `rounded-2xl border border-th-border bg-th-surface shadow-2xl`）およびヘッダ（[ModalHeader.tsx](../../../src/components/ui/ModalHeader.tsx) 準拠）を他モーダルと統一し、外枠左側の色ラベル（`border-l-[6px]`）および付箋色背景を外す。
  - [NoteWriteHeader.tsx](../../../src/components/modal/NoteWriteHeader.tsx) 左側に機能名（「付箋新規作成」／「付箋編集」）を表示する。
- **メタデータ欄の配置・表現・キーボード操作統一**
  - 「連結」見出し横の `<Link2>` アイコンを削除し、「色」「タグ」見出しと揃える。
  - 「タグ」（[NoteTagEditor.tsx](../../../src/components/modal/NoteTagEditor.tsx)）と「連結」（[NoteLinksSection.tsx](../../../src/components/modal/NoteLinksSection.tsx)）について、1 行目に「見出しラベル＋入力欄（`input`）」を「色」と同じ横並びで改行なし配置し、2 行目に確定済みタグチップ・連結済み付箋一覧を配置する（`NoteLinksSection` の現行「連結済み付箋一覧 → 入力欄」の順序を入れ替え、狭い画面でも入力欄が窮屈にならないよう `min-w-0 flex-1` ベースで伸縮させる）。
  - 「色」選択は WAI-ARIA の `radiogroup`（`role="radiogroup"` / `role="radio"`）＋ roving tabindex 構成とし、`Markdown` 入力欄から `Tab` で「色」へフォーカス移動した後は次の `Tab` で「タグ」入力欄へ直接進み、「色」内の選択移動は左右方向キー（`ArrowLeft` / `ArrowRight`）で行えるようにする。
  - モーダルが開かれた時（新規・編集問わず、モーダル内の対象付箋切り替え時も含む）に、本文（Markdown）入力欄へ自動でフォーカスを当てる。
- **旧名ファイル・シンボルのリネーム**
  - [NoteDetailHeader.tsx](../../../src/components/modal/NoteDetailHeader.tsx) → `NoteWriteHeader.tsx`（コンポーネント・Props 名も同期）
  - [NoteDetailBanners.tsx](../../../src/components/modal/NoteDetailBanners.tsx) → `NoteWriteBanners.tsx`（同上）

## 完了条件

- `NoteWriteModal` からピン留めトグルと「連結先作成」ボタンが削除され、一覧／フォーカスビュー側の同機能に支障がないこと。
- 「色」「タグ」「連結」の横並び入力フォーマットと見出し表記が統一されていること。
- `NoteDetail*` 名称のファイルおよびシンボルが残っていないこと。
- 関連する単体・E2E テストが追従し、`npm test`、`npm run lint`、および `npm run build` がパスすること。
