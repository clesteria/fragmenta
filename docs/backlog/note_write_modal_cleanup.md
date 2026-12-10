# NoteWriteModal の重複導線・フォーム配置整理と旧名リネーム

- **想定区分（目安）**: PATCH

## 概要

[NoteWriteModal.tsx](../../src/components/modal/NoteWriteModal.tsx) から一覧側と重複する操作導線を削ぎ落とし、メタデータ入力欄の配置統一と旧モーダル名（`NoteDetail*`）のまま残っているファイル・シンボル名の解消を行う。

> [!NOTE]
> モーダルヘッダやアイコンボタンの共通化は [modal_and_icon_button_unification.md](./modal_and_icon_button_unification.md) と連携して設計を揃える。

## 現状と課題

- **重複操作導線の残存**:
  - [NoteDetailHeader.tsx](../../src/components/modal/NoteDetailHeader.tsx) 左上の「ピン留め / ピン留め中」トグルと、[NoteLinksSection.tsx](../../src/components/modal/NoteLinksSection.tsx) 内の「連結先作成」ボタンは、一覧の選択 UI（[SingleNoteActionFabs.tsx](../../src/components/ui/SingleNoteActionFabs.tsx)・[BulkActionBar.tsx](../../src/components/layout/BulkActionBar.tsx)）・コンテキストメニュー・フォーカスビューから直接実行できるようになった現在ではフォーム内の責務と重複している。
  - 特に「連結先作成」ボタンは編集モーダルを閉じて新規作成モーダルへ遷移するため、編集中内容の破棄確認を挟む煩雑な導線になっている。
- **メタデータ欄の配置・表現の不統一**:
  - 「色」（[NoteWriteModal.tsx](../../src/components/modal/NoteWriteModal.tsx)）はラベルの横に改行なしで操作要素が並ぶのに対し、「タグ」（[NoteTagEditor.tsx](../../src/components/modal/NoteTagEditor.tsx)）と「連結」（[NoteLinksSection.tsx](../../src/components/modal/NoteLinksSection.tsx)）はラベルの下に入力欄が改行配置されており、空間の使い方が揃っていない。
  - 「連結」見出しの横にだけ `<Link2>` アイコンが付いており、「色」「タグ」の見出しと不統一になっている。
- **旧名ファイルの残存**:
  - モーダル本体が `NoteWriteModal.tsx` へリネームされた後も、専用サブコンポーネントである [NoteDetailHeader.tsx](../../src/components/modal/NoteDetailHeader.tsx) と [NoteDetailBanners.tsx](../../src/components/modal/NoteDetailBanners.tsx) が旧名（`NoteDetail*`）のまま残っている。

## 対応方針

- **重複導線の削除**:
  - ヘッダのピン留めトグルおよび関連 Props（`onTogglePin` 等）を削除する。
  - [NoteLinksSection.tsx](../../src/components/modal/NoteLinksSection.tsx) の「連結先作成」ボタンおよび関連コールバック（`attemptCreateNextNote` / `onCreateNextNote` 等）を削除し、連結セクションは既存付箋の検索・追加・解除に絞る。
- **メタデータ欄の配置・表現統一**:
  - 「連結」見出し横の `<Link2>` アイコンを削除する。
  - 「タグ」「連結」ともに、1 行目に「見出しラベル＋入力欄（`input`）」を「色」と同じ横並びで配置し、2 行目に確定済みタグチップ・連結済み付箋一覧を配置する（狭い画面でも入力欄が窮屈にならないよう `min-w-0 flex-1` ベースで伸縮させる）。
- **旧名ファイル・シンボルのリネーム**:
  - [NoteDetailHeader.tsx](../../src/components/modal/NoteDetailHeader.tsx) → `NoteWriteHeader.tsx`（コンポーネント・Props 名も同期）
  - [NoteDetailBanners.tsx](../../src/components/modal/NoteDetailBanners.tsx) → `NoteWriteBanners.tsx`（同上）
- **検証**:
  - モーダル内のピン留めや連結先作成に依存している単体・E2E テストがないか確認して必要に応じ更新し、`npm test` / `npm run lint` / `npm run build` をパスさせる。
