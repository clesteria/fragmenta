# Task 06: App.tsx からのモーダル群 JSX の条件付き分離

## 目的

[src/App.tsx](../../../../src/App.tsx) の `Suspense` 配下に並んでいる遅延ロードモーダル群の JSX を、`React.lazy` 定義と高頻度再レンダー回避の条件を守ったうえで独立コンテナへ分離する。

## 要件・仕様

- **コンポーネント切り出し（`src/components/modal/AppModals.tsx`）**
  - 11 個の `lazy(() => ...)` 定義は必ずモジュールトップレベルに維持し、再レンダーごとの `Suspense` 再発火を防ぐ。
  - 条件付きラッパーや不安定な `key` を挟まず、単一 `<Suspense fallback={<ModalLoadingFallback />}>` 内でフラットに描画し、編集中モーダル（`NoteDetailModal` 等）の再マウントを防ぐ。
  - 単純に `notes`・`searchQuery`・`selectedNoteIds` を丸ごと props で受け取らず、開いているモーダルに必要な最小限の値・コールバックのみを受け渡して未表示モーダルの評価コスト増大を防ぐ。

## 完了条件

- `App.tsx` から遅延ロードモーダル群の `lazy` 定義と `Suspense` 配下の JSX が `AppModals.tsx` へ分離されていること。
- 検索入力やカード選択時に未表示モーダルへの不要な再評価が波及せず、編集中モーダルの再マウントも発生しないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
