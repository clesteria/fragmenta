# フォーカスビューの操作系 FAB 統一と関連引き出しの改善

## 概要

フォーカスビュー（[NoteChainFocusModal.tsx](../../src/components/modal/NoteChainFocusModal.tsx)）のカード右上メニューを廃止して右下 FAB へ統一し、画面下部中央の「関連（N件）」バーも同 FAB 群の最上段へ統合する。あわせて関連ボトムシートの閉じ操作を下スワイプ中心へ整理する。

## 現状と課題

- メイン一覧では単体選択時の操作を右下 FAB（[BulkActionBar.tsx](../../src/components/layout/BulkActionBar.tsx)）へ統一しているが、フォーカスビューではカード右上の `⋮` メニュー（[NoteCard.tsx](../../src/components/masonry/NoteCard.tsx) の `showMenuButton`）が残っており、編集・コピー・ピン留め以外の単体操作（タグ・色・連結作成・削除）も行えず操作体系が分断されている。
- 2 ホップ関連付箋の起動バーが画面下部中央にトースト風の見た目で独立配置されており、フォーカスビューへ右下 FAB を置くと狭幅端末での干渉要因になり得る。
- 関連ボトムシートのヘッダがクリック閉じになっており、モバイルで引き出しを下へ戻す操作感と合致していない。
- 関連表示のアイコンに `Sparkles` を使用しているが、AI 生成や装飾を連想させやすく「関連する付箋」の意味合いとして視覚的な納得感が薄い。

## 対応方針

- **カード右上メニューの廃止と右下 FAB 化**:
  - [NoteCard.tsx](../../src/components/masonry/NoteCard.tsx) の `showMenuButton` およびフォーカスビュー専用のカード上メニュー表示を削除し、カード表示を一覧と完全に揃える。
  - [NoteChainFocusModal.tsx](../../src/components/modal/NoteChainFocusModal.tsx) の右下に、単体選択時 [BulkActionBar.tsx](../../src/components/layout/BulkActionBar.tsx) から「フォーカスビューを開く」を除いた構成の FAB を配置する（共通化または再利用構成を検討する）。
  - 閲覧専用モード（`isReadOnly`）時は編集系アクションを出さず、「関連」FAB のみ単独で表示する。
- **「関連」ボタンの FAB 最上段統合とバッジ／アイコン刷新**:
  - 下部中央の「関連（N件）」バーを廃止し、単体選択 FAB で「フォーカスビュー」が抜けた最上段の位置へ「関連」FAB を配置する。
  - 関連付箋が 0 件の場合もボタン自体は表示し、`disabled` とする。
  - 件数は [TopActionBar.tsx](../../src/components/layout/TopActionBar.tsx) の通知ボタンと同様の右上丸バッジで表示する（バッジ色や 0 件時のバッジ非表示など細部はタスク化時に確定）。
  - アイコンは `Sparkles` から、付箋同士のつながりを示す `Waypoints`（または `Orbit`）への変更を第一候補として採用を検討する（共有アイコン誤認を避けるため `Share2` は使用しない）。
- **関連ボトムシートの下スワイプ格納**:
  - ボトムシートのヘッダ領域クリックによる閉じ操作を廃止し、「ヘッダ（および必要に応じて内部スクロール上端）からの下スワイプ」「背景オーバーレイのタップ／クリック」「`Escape`」で格納できるようにする（スワイプ追従・閾値判定は [lightboxSwipeUtils.ts](../../src/components/modal/lightboxSwipeUtils.ts) の設計を踏襲する）。
