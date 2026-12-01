# Task 03: トースト・下部フローティングバーの出入りアニメーション

## 目的

操作結果やモード遷移を伝える上部トーストおよび下部フローティングバー群に出入りアニメーションを付与し、「通知が発生して消えた」「操作モードに入った／抜けた」というフィードバックを明確にする。

## 要件・仕様

- **上部トースト（`StatusToast.tsx`）の出現・退場アニメーション**
  - `src/components/layout/StatusToast.tsx` の各トーストに対し、出現時は軽くフェードインし、消滅時（自動消滅・手動閉じる双方）は上方向へフェードしながら流れていく退場アニメーションを実装する。
  - 退場アニメーション完了後に DOM からアンマウントする制御を組み込む。
- **下部フローティングバー・トースト群のポップアップ出現・退場アニメーション**
  - 対象コンポーネント:
    - `src/components/layout/UndoToast.tsx`
    - `src/components/layout/PendingSyncToast.tsx`
    - `src/components/layout/BulkActionBar.tsx`
    - `src/components/layout/TagManageBar.tsx`
  - 出現時は下からポップアップするようにスライドアップ＋フェードインし、消滅時は対になる動き（下へのスライドダウン＋フェードアウト）で閉じるようにする。
  - 汎用モーダル（`ModalOverlay`）・コンテキストメニュー（`ContextMenu`）は即時性を優先し、本タスクの対象外とする。
- **時間とアクセシビリティ**
  - 遷移時間は `150ms〜200ms` 程度に抑え、`prefers-reduced-motion: reduce` 時はアニメーションを無効化する。

## 完了条件

- 上部トーストが消える際、上方向へフェードしながら消滅すること。
- 下部フローティングバーおよび下部トーストが、下からポップアップして現れ、下へ戻るように消えること。
- `prefers-reduced-motion: reduce` 設定時にアニメーションが抑止されること。
- `npm test` および `npm run build` がパスすること。
