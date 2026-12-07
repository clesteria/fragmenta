# Task 03: 付箋カード長押しアニメーションのコマ抜け・急縮小の改善

## 目的

付箋カード長押し時に、アニメーションの間のコマが抜けたようにギュッと急激に縮小して見える現象（特にモバイル表示時）を解消し、PC・モバイル双方で滑らかに縮小するよう改善する。

## 要件・仕様

- **長押し縮小アニメーションの分離（[src/components/masonry/NoteCard.tsx](../../../../src/components/masonry/NoteCard.tsx), [src/index.css](../../../../src/index.css)）**
  - `transition-duration` を押下途中で動的に切り替える方式（`duration-150` → `duration-[360ms]`）をやめ、長押し中（`isLongPressing`）の縮小は独立した CSS `@keyframes` アニメーション（`note-long-press-shrink`: `from { scale: 0.99; } to { scale: 0.95; }`、`360ms linear forwards`）として適用する。
  - 開始値を押下直後の `active:scale-[0.99]` と揃えることで、90ms 時点で `scale: 1` へ巻き戻らず連続して縮小するようにする。また、長押し中も `hover:-translate-y-0.5` を維持して PC ホバー時の上下段差を抑止し、`LONG_PRESS_VISUAL_DELAY_MS`（90ms）待機後の 360ms 間が一定の速度で滑らかに縮小するようにする。
- **アクセシビリティ・既存挙動の維持**
  - `prefers-reduced-motion`（`motion-reduce`）指定時のアニメーション抑止を維持する。
  - キャンセル・離脱・完了時は速やかに通常状態へ戻ることを維持する。

## 完了条件

- PC・モバイル双方で付箋カードを長押しした際、90ms 待機後から 450ms 完了までコマ抜けなく滑らかに縮小すること。
- 通常のタップ／クリック反応や長押しキャンセル時の復帰に違和感がないこと。
- `npm test` および `npm run build` がパスすること。
