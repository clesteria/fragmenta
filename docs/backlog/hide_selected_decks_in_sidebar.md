# サイドバー Decks の選択済み項目を Tags と同じく非表示にする

- **想定区分（目安）**: MINOR

## 概要

サイドバー `Decks` で選択中（`Include` / `Exclude`）の項目を、`Tags` と同様に一覧から非表示にして挙動を統一する。

> [!NOTE]
> `Tags` の Pinned 機能オミット（[omit_pinned_tags.md](./omit_pinned_tags.md)）とあわせて、サイドバーの整理として次バージョン以降で検討する。

## 現状と課題

- `src/components/layout/SidebarDeckSection.tsx` では、`props.decks` を全件描画し、選択中の項目はハイライト（`Include`）や取り消し線（`Exclude`）で一覧に残している。
- `Tags` との挙動差について、過去の仕様で意図的に残すと明示した記録はない。

## 対応方針

- 選択中（`includedDeckIds` / `excludedDeckIds`）の Deck をサイドバー一覧から除外して `Tags` と挙動を統一する。
- 全 Deck が選択中になったときの空見出しの扱い、および選択中は右クリックから編集・削除・移動ができない点の実運用上の影響を確認する。
