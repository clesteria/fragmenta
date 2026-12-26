# 一覧でのドラッグによるカードの範囲選択

## 概要

一覧画面（[MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx)）において、マウス等のポインタードラッグで矩形（マーキー／ラバーバンド）を描き、交差した複数の Card をまとめて選択する機能の導入を検討する案。

## 棄却理由（実装しない背景）

- **既存機能・操作との競合が大きい**:
  - `custom` ソートかつ編集可能時は、選択中 Card への HTML5 Drag & Drop による並び替え（[MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx) の `canDragReorder`）が実装済みであり、ドラッグ操作の意図が競合する。
  - Card 上には本文テキスト選択、画像・タグ・リンクのクリック、タッチ長押し（[CardItem.tsx](../../../src/components/masonry/CardItem.tsx)）が存在するため、Card 上からのドラッグ開始はこれらと衝突する。
  - タッチ環境（`pointer: coarse`）では縦スクロールと競合するため、そもそも対象外にする必要がある。
- **カード間の余白が狭く、余白開始に限定しても有効性が低い**:
  - 競合回避のために「グリッド余白・背景からのドラッグ開始（非 `coarse` ポインタのみ）」に限定すると、Card 間隔が `gap-3 md:gap-4`（12〜16px）と狭く開始地点が狙いにくい。
  - 操作可能な条件（デスクトップ限定・余白開始限定・非 Read-Only・非タグ管理モード）を絞るほど、日常的に使える機能としての有効性が薄れる。
- **無限スクロール・リフローとの整合コストが高い**:
  - 段階表示（`visibleCount`）で未マウントの Card は `itemEls` に存在しないため、ドラッグ対象は描画済み Card に限られる。
  - オートスクロールや画像読み込み・`ResizeObserver` による高さ変化リフローまで含めて交差判定を維持すると、実装難度・保守コストが大きく膨らむ。
- **代替手段に対して投資対効果が見合わない**:
  - 現状でも単体トグル（`Cmd/Ctrl+クリック`・長押し・`Space`）と全選択（`Cmd/Ctrl+A`）が利用可能（[useSelectionAndTagManage.ts](../../../src/hooks/useSelectionAndTagManage.ts)）。
  - まとまった複数枚を手早く選ぶ需要が出た場合も、矩形ドラッグより低コストかつ競合の少ない `Shift+クリック` による範囲選択の方が合理的である。
