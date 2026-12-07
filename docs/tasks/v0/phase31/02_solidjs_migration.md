# Task 02: React から SolidJS への UI ランタイム移行

> [!IMPORTANT]
> 本タスクは [Task 01](./01_e2e_performance_benchmark.md) のベンチマーク作成および現行 React 版の計測結果記録を完了した後に、その実測結果を踏まえて実施可否を判断する（実施見送り・保留とする場合は、本タスクファイルをクローズまたは `docs/backlog/` へ戻す）。

> [!NOTE]
> 関連するバックログ・タスクとして [app_tsx_responsibility_split.md](../../../backlog/pending/app_tsx_responsibility_split.md)・[Task 04](./04_initial_bundle_lazy_loading.md)・[masonry_virtual_scroll.md](../../../backlog/pending/masonry_virtual_scroll.md) が存在する。

## 目的

現行の React 19 ベースの UI ランタイムから SolidJS へ移行し、初期バンドルサイズ削減・細粒度リアクティビティによる再描画抑制・Hooks 制約と状態集中の解消を図る。
なお、`src/domain/`・`src/repositories/`・`src/byos/`・`src/storage/` の純粋 TypeScript 層は UI ランタイム非依存（React だけでなく `solid-js` にも非依存）のまま維持し、変更対象外とする。

## 要件・仕様

- **1. 状態管理の再設計とリアクティブ粒度**
  - **コンポーネント外ストアへの再編**: React の `src/hooks/` 構造をそのまま 1対1 移植するのではなく、コンポーネント外で定義する `createSignal` / `createStore` / `createMemo` ベースのストアへ状態管理を疎結合に再設計し、[App.tsx](../../../../src/App.tsx)・[useNotes.ts](../../../../src/hooks/useNotes.ts) の状態集中と props バケツリレーを解消する。
  - **ノート配列の細粒度更新**: `createStore` + `reconcile(..., { key: 'id' })` 等を用いて同一 `id` の変更フィールドに紐づく DOM のみを局所更新する（`ResizeObserver` による Masonry 再配置トリガーは維持する）。
  - **リソース寿命の明示化**: [useNoteImage.ts](../../../../src/hooks/useNoteImage.ts) のような依存配列起因の再実行リスクを排除し、`onCleanup` による明示的なリソース解放（`URL.revokeObjectURL`）へ整理する。
- **2. ビルド・ツールチェーン・コンポーネント移行**
  - **ビルド・TypeScript・Lint 設定**: `@vitejs/plugin-react` を `vite-plugin-solid` へ置き換え、[vite.config.ts](../../../../vite.config.ts) の `manualChunks`（`vendor-react` → `vendor-solid` 等）を調整する。[tsconfig.app.json](../../../../tsconfig.app.json) を `"jsx": "preserve"`・`"jsxImportSource": "solid-js"` に設定し、`eslint-plugin-react-hooks` / `eslint-plugin-react-refresh` を `eslint-plugin-solid` へ置き換える。
  - **コンポーネント・組み込み API**: [AppModals.tsx](../../../../src/components/modal/AppModals.tsx) の遅延ロード境界を `Suspense` / `lazy` へ、[ErrorBoundary.tsx](../../../../src/components/ErrorBoundary.tsx) を SolidJS 標準 `<ErrorBoundary>` へ移行する。[MasonryGrid.tsx](../../../../src/components/masonry/MasonryGrid.tsx) や [NoteChainFocusModal.tsx](../../../../src/components/modal/NoteChainFocusModal.tsx) の `useLayoutEffect`・FLIP 計測を `onMount` / `createEffect` と `<For>` による DOM 再利用ベースへ整理し、React 固有属性・イベント（`className` / `htmlFor`、`onChange` と `onInput`、Props 非分割代入・`splitProps`）を SolidJS 規約へ統一する。
  - **エコシステム置換**: `lucide-react` → `lucide-solid`。[MarkdownRenderer.tsx](../../../../src/components/MarkdownRenderer.tsx) は純粋 TS 層（`src/domain/markdown.ts`）の AST を受け取る JSX 部分のみを移植し、`sanitizeMarkdownUrl`・外部リンク `target="_blank" rel="noopener noreferrer"`・`onClick` の `stopPropagation` を維持する。
- **3. テスト方針と設計書同期**
  - **Store 単体 + E2E の二層テスト**: 独立ストアへ切り出した状態遷移ロジックについて Vitest（`createRoot` 等）で Store 単体テストを整備し、実 DOM 計測・フォーカス・3 ブラウザ差異の担保は `e2e/` の Playwright E2E テストで行う。
  - 移行に伴い構成・ビルド・依存ライブラリが変化する箇所について、[docs/design_spec.md](../../../../docs/design_spec.md)（および必要に応じ `README.adoc`）を同期する。
- **4. 付箋移動アニメーション（FLIP）の安定化**
  - [MasonryGrid.tsx](../../../../src/components/masonry/MasonryGrid.tsx) におけるカード再配置時の FLIP アニメーションで、進行中の Web Animations（`el.animate()`）と `getBoundingClientRect()` による座標計測が干渉してガタつき・ワープが起きないよう、計測前に進行中アニメーションをキャンセルしてレイアウト座標を正確に取得する。
  - `ResizeObserver` によるカード高さ更新が短時間に連続発火した際は `requestAnimationFrame` 等で高さ反映をまとめ、アニメーション中の多重再配置を抑制する。

## 完了条件

- 既存機能が維持され、`e2e/` の全 Playwright E2E テスト、`npm test`、`npm run lint`、および `npm run build` がパスすること。
- [Task 01](./01_e2e_performance_benchmark.md) で取得した現行 React 版のベンチマーク実測値（初期表示・フィルタ切り替え・1 件編集等）と同一条件で比較し、劣化がないこと（局所更新では改善していること）。
- フィルタ切り替え・並び替え・ピン留め等による付箋移動時の FLIP アニメーションで、連続再計測や進行中アニメーションとの干渉によるガタつきが発生しないこと。

## SolidJS 移行後の計測結果（React 版との比較）

- **測定日時**: 2026-12-07 09:33 JST
- **実行方法**: `npm run bench:e2e`（`--workers=1` 直列実行、ウォームアップ 1 回 ＋ 本計測 5 回の中央値）
- **ビルド成果物（主要チャンク）**: `vendor-solid` 31.28 kB（gzip: 11.98 kB）、`index` 300.12 kB（gzip: 83.09 kB）

### 3 ブラウザ共通レイテンシ中央値（ms）

| ブラウザ |  件数 | 初期表示 | 高頻度タグ適用 | 高頻度解除 | 低頻度タグ適用 | 低頻度解除 | デッキ適用 | デッキ解除 | 1件編集＋ピン留め |
| -------- | ----: | -------: | -------------: | ---------: | -------------: | ---------: | ---------: | ---------: | ----------------: |
| `blink`  |   500 |   108.01 |          83.62 |     100.20 |          81.84 |     100.33 |      82.78 |      99.98 |             77.40 |
| `blink`  | 1,000 |   124.28 |         100.31 |     118.69 |          79.90 |     116.72 |      84.07 |     116.55 |             96.07 |
| `webkit` |   500 |   117.52 |          91.01 |     115.87 |          79.84 |     117.33 |      96.92 |     116.49 |             91.52 |
| `webkit` | 1,000 |   140.79 |          99.81 |     148.20 |          78.51 |     136.48 |      94.98 |     148.24 |             94.33 |
| `gecko`  |   500 |   152.42 |         129.64 |     154.33 |         117.24 |     134.34 |     129.33 |     165.28 |            141.11 |
| `gecko`  | 1,000 |   179.90 |         151.66 |     199.06 |         130.56 |     160.80 |     148.13 |     199.27 |            169.55 |

### Chromium（`blink`）固有メトリクス中央値（React 版比較）

|  件数 |                JSHeapUsed (MB) |                       DOM Nodes | Long Tasks (回 / 合計 ms) |
| ----: | -----------------------------: | ------------------------------: | ------------------------: |
|   500 | 41.23（React: 47.52 / -13.2%） |  6,846（React: 9,096 / -24.7%） |                  0 / 0.00 |
| 1,000 | 41.88（React: 47.99 / -12.7%） | 9,896（React: 12,437 / -20.4%） |                  0 / 0.00 |
