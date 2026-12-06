# Task 04: フォーカスビューの操作系 FAB 統一と関連引き出しの改善

## 目的

フォーカスビュー（[NoteChainFocusModal.tsx](../../../src/components/modal/NoteChainFocusModal.tsx)）のカード右上メニューを廃止して右下 FAB へ統一し、下部中央の「関連（N件）」バーも同 FAB 群の最上段へ統合する。あわせて関連ボトムシートの格納操作を下スワイプ中心へ整理する。

## 要件・仕様

- **カード右上メニューの廃止と右下 FAB 化**
  - [NoteCard.tsx](../../../src/components/masonry/NoteCard.tsx) の `showMenuButton` およびフォーカスビュー専用のカード上メニュー表示を削除し、カード表示を一覧と完全に揃える（不要となる関連 props・余白調整も整理する）。
  - [NoteChainFocusModal.tsx](../../../src/components/modal/NoteChainFocusModal.tsx) の右下に、単体選択時 [BulkActionBar.tsx](../../../src/components/layout/BulkActionBar.tsx) から「フォーカスビューを開く」を除いた構成の FAB（タグ追加・タグ解除・カラー・連結先作成・本文コピー・ピン留め／解除・削除・編集）を配置する（共通化または再利用可能な構成を検討する）。
  - 閲覧専用モード（`isReadOnly`）時は編集系アクションを表示せず、「関連」FAB のみ単独で表示する。
- **「関連」ボタンの FAB 最上段統合・バッジ・アイコン刷新**
  - 下部中央の「関連（N件）」バーを廃止し、単体選択 FAB で「フォーカスビュー」が抜けた最上段の位置へ「関連」FAB を配置する。
  - アイコンには `Waypoints` を採用する。
  - 関連付箋が 0 件の場合もボタン自体は表示して `disabled` とし、バッジは表示しない。
  - 関連付箋が 1 件以上の場合は、[TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx) の通知バッジと同形状の右上丸バッジを `bg-[var(--th-accent)] text-[var(--th-on-accent)]`（`99` 超は `99+`）で表示する。
- **関連ボトムシートの下スワイプ格納**
  - 関連ボトムシートのヘッダ領域クリックによる閉じ操作を廃止し、「ヘッダ部分からの下スワイプ」「背景オーバーレイのタップ／クリック」「`Escape`」で格納する。
  - スワイプの追従・閾値判定は [lightboxSwipeUtils.ts](../../../src/components/modal/lightboxSwipeUtils.ts) を参考に純粋関数化し、単体テストを整備する。
- **設計書・関連テストの同期**
  - 変更内容に合わせて [design_spec.md](../../design_spec.md) および関連テストを更新する。

## 完了条件

- フォーカスビューのカード上にメニューボタンがなく、右下 FAB（編集可能時は単体操作＋関連、閲覧専用時は関連のみ）から各操作および関連シート起動が行えること。
- 関連 0 件時は関連 FAB が `disabled`（バッジなし）、1 件以上時は `Waypoints` アイコン＋アクセント背景バッジ付きで表示されること。
- 関連ボトムシートがヘッダの下スワイプ・背景クリック・`Escape` で閉じ、ヘッダクリックでは閉じないこと。
- `npm test` および `npm run build` がパスすること。
