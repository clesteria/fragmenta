# Task 05: SolidJS 移行前後の UI 要素・見た目差分の監査と是正

## 目的

React ベースライン（`b472a9b`）から SolidJS への移行（`335c6ae`）時に意図せず混入・欠落・変更された UI 要素・CSS クラス・表示条件を全コンポーネント横断で監査し、移行前の見た目・挙動を正確に復元する。

## 事前確認で判明した主な差分

- **[NoteCard.tsx](../../../../src/components/masonry/NoteCard.tsx)**
  - **メタデータ行右上の `+{linkedCount()}` 表示の混入**: 移行前は `<Link2>` アイコンと `title` / `aria-label`（`連結付箋（+${linkedCount}件）`）のみであり、カード右上の `+{linkedCount}` 数値表示は存在しなかった。
  - **本文クラスの誤変更と空判定の欠落**: 移行前は `note.content` が非空の場合のみ `class="markdown-body line-clamp-12 px-1 py-0.5 text-th-text"` で描画していたが、移行後は空判定なしで未定義クラス `note-markdown`（`min-w-0 px-1 text-13 leading-relaxed break-words text-th-text-strong`）に置き換わっており、[src/index.css](../../../../src/index.css) の `.markdown-body` スタイルおよび 12 行省略（`line-clamp-12`）が外れている。

## 要件・仕様

- **1. 全コンポーネントの UI パリティ監査**
  - React ベースライン（`b472a9b`）と現行コードの `src/components/**/*.tsx` および `src/App.tsx` を対象に、意図しない UI 要素の増減・CSS クラス差分・条件分岐（`Show` / `For`）の欠落がないか全件確認する。
  - 特に JSX 要素構造、`aria-label` / `title` / 表示文言、Tailwind クラス・カスタム CSS クラス（`.markdown-body` 等）の欠落・誤記を網羅的に点検する。
- **2. 検出差分の是正**
  - `NoteCard.tsx` の右上 `+{linkedCount()}` 表示を削除する。
  - `NoteCard.tsx` の本文描画を `<Show when={props.note.content}>` と `class="markdown-body line-clamp-12 px-1 py-0.5 text-th-text"` へ復元する。
  - 監査で追加検出された意図しない UI 差分があれば合わせて是正する。

## 完了条件

- `NoteCard.tsx` をはじめ全コンポーネントにおいて、SolidJS 移行に起因する意図しない UI 要素・CSS クラス・表示条件の差分が解消されていること。
- `npm test`、`npm run lint`、`npm run build`、および `npm run test:e2e` がパスすること。
