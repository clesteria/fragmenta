# React から SolidJS への UI ランタイム移行

## 概要

現行の React 19（`vendor-react`: 非圧縮 約 223 kB / gzip 約 69 kB）から SolidJS へ UI ランタイムを移行し、以下の改善を図る。

- **初期バンドルサイズの大幅削減**: ランタイムを gzip 数 kB 台へ圧縮し、初期ロード・パース負荷を下げる。
- **仮想 DOM オーバーヘッドの排除**: 細粒度リアクティビティ（Signals）により、ノート数増加時の再レンダリング負荷や GC 圧迫を抑える。
- **Hooks 制約と状態集中の解消**: `useEffect` / `useCallback` / `useMemo` の依存配列管理や stale closure のリスクをなくし、肥大化した [App.tsx](../../src/App.tsx)（1,600行）および [useNotes.ts](../../src/hooks/useNotes.ts)（1,026行）の状態管理を疎結合に整理する。

なお、`src/domain/`・`src/repositories/`・`src/byos/`・`src/storage/` の純粋 TypeScript 層は UI 非依存のため変更対象外とする。

## 移行スコープ・技術方針

- **ビルド・TypeScript 設定**:
  - `@vitejs/plugin-react` を `vite-plugin-solid` へ置き換え、[vite.config.ts](../../vite.config.ts) の `manualChunks` を調整する。
  - [tsconfig.app.json](../../tsconfig.app.json) の `jsxImportSource` を `"solid-js"` に設定する。
- **状態管理の再設計**:
  - コンポーネント外で定義できる `createSignal` / `createStore` / `createMemo` を活用し、`App.tsx` 経由の props バケツリレーと多段 `useEffect` による連鎖更新を解消する。
  - [useNoteImage.ts](../../src/hooks/useNoteImage.ts) のような依存配列起因の再実行リスクを排除し、`onCleanup` による明示的なリソース解放（`URL.revokeObjectURL`）へ整理する。
- **コンポーネント・組み込み API の移行**:
  - `Suspense` / `lazy` による 6 モーダルの遅延ロードを SolidJS の `Suspense` / `lazy` へ移行する。
  - クラスコンポーネントの [ErrorBoundary.tsx](../../src/components/ErrorBoundary.tsx) を SolidJS 標準の `<ErrorBoundary>` へ置き換える。
  - [MasonryGrid.tsx](../../src/components/masonry/MasonryGrid.tsx) や [NoteChainFocusModal.tsx](../../src/components/modal/NoteChainFocusModal.tsx) の `useLayoutEffect`・FLIP 計測を `onMount` / `createEffect` と `<For>` による DOM 再利用ベースへ整理する。
- **エコシステムライブラリの置換**:
  - `lucide-react` → `lucide-solid`
  - `react-markdown`（[MarkdownRenderer.tsx](../../src/components/MarkdownRenderer.tsx)）→ `solid-markdown` または `unified` / `remark-gfm` を用いた自前 HAST レンダラへ置換（`sanitizeMarkdownUrl`、外部リンク `target="_blank" rel="noopener noreferrer"`、`onClick` の `stopPropagation` 挙動を必ず維持する）。

## 検証・留意事項

- 現行の `vitest` は `environment: 'node'` でドメイン・リポジトリ層のみをテストしており、UI コンポーネントの自動テストが存在しない。
- 移行後はコンパイル・型チェック通過だけでなく、全画面・全操作のブラウザ実機検証（Masonry 再配置、タグ長押し・右クリック、画像ペースト、モーダル遅延ロード、ErrorBoundary 復旧）を実施する。
- SolidJS 特有の「Props の分割代入によるリアクティビティ喪失」のサイレントバグを混入させないよう留意する。

## 他候補を選外とした理由

- **Preact（`preact/compat`）**:
  - バンドルサイズ削減（gzip 約 64 kB 減）を最小工数・低リスクで達成できる点は優秀だが、Hooks の依存配列管理や仮想 DOM ベースの再レンダリング構造といった設計面の課題はそのまま残るため、抜本的な移行先としては選外（サイズ削減のみを急ぐ場合の次点候補）。
- **Hono JSX（`hono/jsx/dom`）**:
  - ランタイムは極小だが、Hooks + 仮想 DOM モデル自体は React と同じであり構造課題が解決しない。加えて `react-markdown` / `lucide-react` / `Suspense` / `useLayoutEffect` の互換レイヤーが無く自前実装コストが高い上、Hono サーバーとコンポーネントを共有する前提もない完全静的 SPA の本アプリには適さないため選外。
- **Svelte 5**:
  - Runes による細粒度リアクティビティ・最小クラスのバンドル・ボイラープレート削減の面では有力だが、JSX 資産を流用できず全 30 コンポーネントを `.svelte`（SFC）へ構文レベルで書き換える必要があるため、JSX ベースで移行できる SolidJS を優先し選外。
- **Vue 3（Composition API）**:
  - Hooks の依存配列問題は解消するが、ランタイムサイズ削減幅（gzip 25〜30 kB 程度）が SolidJS や Svelte 5 に劣り、かつ `.vue` ファイルへの全面書き換えも伴うため選外。
- **Lit（Web Components）/ Vanilla TS**:
  - 複数のモーダル・Masonry レイアウト・Markdown 描画・複雑なフォーム状態を持つ SPA において、状態と DOM の同期処理をすべて自前実装するとコードが肥大化し保守性が低下するため選外。
