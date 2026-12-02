# メイソンリーの無限スクロール（段階的描画）

> [!NOTE]
> 列の配置ロジックについては [masonry_shortest_column_layout.md](./masonry_shortest_column_layout.md)、画面外 DOM の破棄を伴う仮想化については [pending/masonry_virtual_scroll.md](./pending/masonry_virtual_scroll.md) を参照。

## 概要

`MasonryGrid` の初期描画件数を制限し、スクロール位置に応じて段階的に付箋を追加描画することで、件数増加時の初回表示や絞り込み時の負荷を軽減する。

## 現状と課題

- [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) は [App.tsx](../../src/App.tsx) から渡される `pinnedChains` と `normalChains` を最初から全件 DOM に描画している。
- テスト規模（150 件程度）では問題ないが、数百〜数千件規模へ増えた場合、初回表示や検索・タグ絞り込みのたびに全件分の `NoteCard` 描画、Markdown パース、FLIP 用の座標計測が一気に発生する。

## 対応方針

- 主に `normalChains` 側に対して初期表示件数の上限（`columnCount` 連動、または大きい画面を基準とした固定値）を設け、`IntersectionObserver` 等でスクロール末尾付近に到達した際に次チャンクを追加描画する。
- 低い列優先配置と組み合わせる場合は、追加分をその時点で最も低い列へ順次足していくことで既存カードの移動を抑える。
- 本アプリはすでに全件データをメモリ上に保持しているため、通信節約ではなく DOM 描画コストの分散として扱う。アプリ内検索・タグ絞り込み・並び順編集モーダルは全件データを対象に維持する。
- ブラウザのページ内検索（Cmd+F / Ctrl+F）は未描画の下位要素にヒットしない点や、末尾までスクロールし続けると DOM 数が累積する点は仕様上の前提として許容する。
