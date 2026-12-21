# トップバー検索ボタンの枠線削除とスタイル統一

- **想定区分（目安）**: PATCH

## 概要

トップバー左側の検索ボタンから常時表示の枠線を削除し、他のトップバーボタンと見た目および当たり判定を統一する。

## 現状と課題

- `src/components/layout/TopActionBar.tsx` のトップバー内ボタンのうち、常時枠線が付いているのは検索ボタンのみ（過去のインライン展開 UI の名残）。
  - モバイルのサイドバー開閉ボタン・ソートボタン・通常時のメニューボタンはいずれも枠なしの `h-8 w-8 rounded-lg text-th-text-muted hover:bg-th-sidebar hover:text-th-text`（メニューボタンは要対応通知がある場合のみ赤枠）。
  - 検索ボタンのみ `h-8 w-8 rounded-full border-2` となっており、トップバー全体で視覚的な統一感を欠いている。

## 対応方針

- `src/components/layout/TopActionBar.tsx` の検索ボタンから常時枠線（`border-2` / `border-th-border-strong` / `border-th-accent`）を削除し、他ボタンと同じ `h-8 w-8 rounded-lg` の当たり判定・ベーススタイルに揃える。
- 非アクティブ時は `text-th-text-muted hover:bg-th-sidebar hover:text-th-text` とし、アクティブ状態（検索パネル開閉中・条件適用中）は `bg-th-accent-soft text-th-accent-text` および既存のインジケータドット／件数バッジで示す。
- 検索ボタンの角丸変更に伴い、PC のインジケータドットおよびモバイルの条件件数バッジの位置が崩れないことを確認する。
