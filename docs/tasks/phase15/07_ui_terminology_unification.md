# Task 07: UI 語彙の統一（「連結」「関連」「付箋作成」）

## 目的

「ピン留め」「タグ」「連結先作成」など他 UI の簡潔な体言止めトーンに合わせ、表記揺れや冗長な文章調になっていた「つながる付箋／繋がる付箋」「関連する付箋」「新しい付箋を作成」等の UI 文言を簡潔な語彙へ統一する。

## 要件・仕様

- **「連結」「関連」への統一**
  - 「つながる付箋」「繋がる付箋」を **「連結」** へ統一する（例：`src/components/modal/NoteLinksSection.tsx`）。
  - 「関連する付箋」を **「関連」** へ統一する（件数表示時は `関連（N件）`）（例：`src/components/modal/NoteRelatedSection.tsx`、`src/components/modal/NoteChainFocusModal.tsx` の `aria-label`・表示文言）。
  - `src/repositories/sampleData.ts` 内のフォーカスビュー説明文についても、変更後の UI 仕様（クリック開閉および「関連」表記）に合わせて整合させる。
- **サイドバー新規作成ボタンの文言短縮**
  - `src/components/layout/Sidebar.tsx` の「新しい付箋を作成」ボタンのラベル、および PC 折りたたみ時ミニサイドバーの `title` / `aria-label` を **「付箋作成」**（または「付箋を作成」）へ短縮し、他 UI の簡潔な語彙と揃える。

## 完了条件

- UI 上のラベル・`aria-label`・サンプルデータの案内文において、該当箇所が「連結」「関連」「付箋作成」へ統一されていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
