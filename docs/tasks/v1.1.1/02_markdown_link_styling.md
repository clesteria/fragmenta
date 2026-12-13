# Task 02: Card 内 Markdown リンクの視認性向上と状態別配色

## 目的

Card 内および関連カード内の Markdown 描画（`.markdown-body`）において、`<a>` 要素にスタイルが定義されておらず平文と区別できない表示になっている不具合を解消する。一般的なリンク表現（未訪問＝青、訪問済み＝紫、下線付き）に合わせつつ、ホバー時はテーマのアクセントカラーで強調表示する。

## 要件・仕様

- **Markdown リンクスタイルの追加（`src/index.css`）**
  - `.markdown-body a` に共通のリンク装飾（`text-decoration: underline`、`text-underline-offset: 2px`）を設定する。
  - LVHA 順（`:link` → `:visited` → `:hover` → `:active`）に従い、以下の状態別配色を適用する：
    - `.markdown-body a:link`: `color: var(--th-note-blue)`
    - `.markdown-body a:visited`: `color: var(--th-note-purple)`
    - `.markdown-body a:hover`, `.markdown-body a:focus-visible`: `color: var(--th-accent-text)`、`text-decoration-color: var(--th-accent)`、`background-color: var(--th-accent-soft)`、`border-radius: 0.2rem`
  - テーマ変数（`--th-note-blue` / `--th-note-purple` / `--th-accent-*`）を参照することで、ライト・ダーク・カスタムテーマのすべてに自動追従させる。

- **既存リンク挙動の維持（`src/components/MarkdownRenderer.tsx`）**
  - URL サニタイズ（`sanitizeMarkdownUrl`）、外部リンクの `target="_blank" rel="noopener noreferrer"`、および Card クリックとの干渉防止（`stopPropagation`）は変更せず維持する。

## 完了条件

- Card 内および関連カード内の Markdown リンクが、未訪問時は青（`--th-note-blue`）、訪問済み時は紫（`--th-note-purple`）、下線付きで描画されること。
- ホバー時およびキーボードフォーカス時にアクセントカラーで強調表示されること。
- ライト／ダーク／カスタムテーマで表示崩れや著しい視認性低下がないこと。
- `npm test`、`npm run build`、`npm run lint` がパスすること。
