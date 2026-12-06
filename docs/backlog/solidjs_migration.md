# React から SolidJS への UI ランタイム移行

> [!NOTE]
> 関連する保留バックログとして [app_tsx_responsibility_split.md](./pending/app_tsx_responsibility_split.md)・[initial_bundle_lazy_loading.md](./pending/initial_bundle_lazy_loading.md)・[masonry_virtual_scroll.md](./pending/masonry_virtual_scroll.md) が存在する。

## 概要

現行の React 19 ベースの UI ランタイムから SolidJS へ移行し、初期バンドルサイズ削減・細粒度リアクティビティによる再描画抑制・Hooks 制約と状態集中の解消を図る。
なお、`src/domain/`・`src/repositories/`・`src/byos/`・`src/storage/` の純粋 TypeScript 層は UI ランタイム非依存（React だけでなく `solid-js` にも非依存）のまま維持し、変更対象外とする。

## 現状と課題

- [App.tsx](../../src/App.tsx)（1,542 行）および [useNotes.ts](../../src/hooks/useNotes.ts)（876 行）に状態管理と `useEffect` / `useCallback` / `useMemo` の依存配列管理が集中し、props バケツリレーや連鎖更新の整理負荷が高い。
- グローバルショートカット（[useGlobalShortcuts.ts](../../src/hooks/useGlobalShortcuts.ts)）、論理フォーカス移動（[logicalFocus.ts](../../src/hooks/logicalFocus.ts)）、画像リソース寿命管理（[useNoteImage.ts](../../src/hooks/useNoteImage.ts)）、モーダル・スクロールロックなど DOM とイベントに密着した処理が多く、React の再レンダー周期と副作用同期の記述が複雑になりやすい。
- 付箋一覧のフィルタ切り替えや 1 件編集・ピン留め等の局所更新でも仮想 DOM 差分比較が走る。
- なお、[MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) や [NoteChainFocusModal.tsx](../../src/components/modal/NoteChainFocusModal.tsx) の DOM 高さ計測・座標計算・FLIP アニメーションの複雑さ自体はブラウザのレイアウト仕様に起因するため、SolidJS へ移行しても残る（`<For>` による DOM 再利用で不要な再生成を抑える範囲の改善に留まる）。

## 対応方針

### 1. 状態管理の再設計とリアクティブ粒度

- **コンポーネント外ストアへの再編**: React の `src/hooks/` 構造をそのまま 1対1 移植するのではなく、SolidJS の強みが最大化するよう、コンポーネント外で定義する `createSignal` / `createStore` / `createMemo` ベースのストアへ状態管理を疎結合に再設計し、[App.tsx](../../src/App.tsx)・[useNotes.ts](../../src/hooks/useNotes.ts) の状態集中と props バケツリレーを解消する。
- **ノート配列の細粒度更新**: 配列全体を `createSignal` で差し替えるのではなく、`createStore` + `reconcile(..., { key: 'id' })` 等を用いて同一 `id` の変更フィールドに紐づく DOM のみを局所更新する（`ResizeObserver` による Masonry 再配置トリガーは維持する）。
- **リソース寿命の明示化**: [useNoteImage.ts](../../src/hooks/useNoteImage.ts) のような依存配列起因の再実行リスクを排除し、`onCleanup` による明示的なリソース解放（`URL.revokeObjectURL`）へ整理する。

### 2. ビルド・ツールチェーン・コンポーネント移行

- **ビルド・TypeScript 設定**:
  - `@vitejs/plugin-react` を `vite-plugin-solid` へ置き換え、[vite.config.ts](../../vite.config.ts) の `manualChunks`（`vendor-react` → `vendor-solid` 等）を調整する。
  - [tsconfig.app.json](../../tsconfig.app.json) を `"jsx": "preserve"`・`"jsxImportSource": "solid-js"` に設定し、`erasableSyntaxOnly` 等の厳格設定と整合させる。
  - `eslint-plugin-react-hooks` / `eslint-plugin-react-refresh` を `eslint-plugin-solid` へ置き換える。
- **コンポーネント・組み込み API**:
  - [AppModals.tsx](../../src/components/modal/AppModals.tsx) の遅延ロード境界を SolidJS の `Suspense` / `lazy` へ移行する。
  - クラスコンポーネントの [ErrorBoundary.tsx](../../src/components/ErrorBoundary.tsx) を SolidJS 標準の `<ErrorBoundary>` へ置き換える。
  - [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) や [NoteChainFocusModal.tsx](../../src/components/modal/NoteChainFocusModal.tsx) の `useLayoutEffect`・FLIP 計測を `onMount` / `createEffect` と `<For>` による DOM 再利用ベースへ整理する。
  - React 固有属性・イベント（`className` / `htmlFor`、`onChange` と `onInput` の使い分け、Props の非分割代入・`splitProps`）を SolidJS 規約へ統一する。
- **エコシステム置換**:
  - `lucide-react` → `lucide-solid`
  - [MarkdownRenderer.tsx](../../src/components/MarkdownRenderer.tsx) は純粋 TS 層（`src/domain/markdown.ts`）の AST を受け取る薄い描画層であるため、JSX 部分のみを移植する（`sanitizeMarkdownUrl`、外部リンク `target="_blank" rel="noopener noreferrer"`、`onClick` の `stopPropagation` を維持）。
- **他候補を選外とした理由**:
  - **Preact（`preact/compat`）**: サイズ削減は低リスクだが Hooks・仮想 DOM 構造の課題が残るため選外。
  - **Hono JSX（`hono/jsx/dom`）**: Hooks + 仮想 DOM モデルが同じであり、`lucide-react` 互換レイヤーも無いため選外。
  - **Svelte 5 / Vue 3**: JSX 資産を流用できず `.svelte` / `.vue` への全面書き換えを伴うため選外。
  - **Lit / Vanilla TS**: モーダル・Masonry・Markdown 描画の DOM 同期を自前実装すると保守性が低下するため選外。

### 3. テスト方針と完了基準

- **二層テスト戦略の踏襲（Store 単体 + E2E）**:
  - **Store 層**: 独立ストアへ切り出した状態遷移ロジック（楽観的更新、Undo、フィルタ連動、同期競合など）について、Vitest（`createRoot` 等）で Store 単体テストを整備する。
  - **UI コンポーネント層**: `jsdom` 上でのコンポーネント単体テストは過剰導入とせず、実 DOM 計測・フォーカス・3 ブラウザ差異の担保は従来どおり `e2e/` の Playwright E2E テストで行う。
- **完了基準**:
  - 既存機能の維持、E2E テスト全通過、および `npm test` / `npm run lint` / `npm run build` のパス。
  - 大量ノート描画の性能基準については、固定の絶対値ではなく、**移行着手前に現行 React 版で取得した同一データ（大量ノート）のベンチマーク実測値（初期表示・フィルタ切り替え・1 件編集等）と比較して劣化がないこと（局所更新では改善していること）**を基準とする。
