# React から SolidJS への UI ランタイム移行（保留）

## 概要

現行の React 19 ベースの UI ランタイムから SolidJS へ移行し、以下の改善を図る案。

- **初期バンドルサイズの削減**: ランタイムを軽量化し、初期ロード・パース負荷を下げる。
- **仮想 DOM オーバーヘッドの排除**: 細粒度リアクティビティ（Signals）により、ノート数増加時の再レンダリング負荷や GC 圧迫を抑える。
- **Hooks 制約と状態集中の解消**: `useEffect` / `useCallback` / `useMemo` の依存配列管理や stale closure のリスクをなくし、肥大化した [App.tsx](../../../src/App.tsx) および [useNotes.ts](../../../src/hooks/useNotes.ts) の状態管理を疎結合に整理する。

なお、`src/domain/`・`src/repositories/`・`src/byos/`・`src/storage/` の純粋 TypeScript 層は UI 非依存のため変更対象外とする。

## Fragmenta の性質との適合性

- **SolidJS の方が向いている性質**:
  - **高密度なキー操作・フォーカス制御・DOM 密着型の動作**: グローバルショートカット（[useGlobalShortcuts.ts](../../../src/hooks/useGlobalShortcuts.ts)）、論理フォーカス移動（[logicalFocus.ts](../../../src/hooks/logicalFocus.ts)）、モーダル制御・リソース解放（[useNoteImage.ts](../../../src/hooks/useNoteImage.ts)）など、最新状態を参照しながらイベントや寿命を管理する処理が多く、Signal 呼び出し＋`onCleanup` のモデルと相性が良い。
  - **完全静的 SPA・ローカルファースト**: ランタイム軽量化と初期ロード負荷の低減がアプリ全体のコンセプトと一致する。
  - **付箋一覧の局所更新**: コンポーネント関数を再実行せず該当 DOM のみを更新できるため、付箋数増加時の再レンダリング抑制コストを下げやすい。
- **過度な期待を避けるべき点（移行しても変わらない部分）**:
  - **Masonry レイアウトの計測・再配置コスト**: [MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx) や [NoteChainFocusModal.tsx](../../../src/components/modal/NoteChainFocusModal.tsx) の DOM 高さ計測・座標計算・FLIP アニメーションの複雑さ自体は、SolidJS へ移行しても残る（`<For>` による DOM 再利用で不要な再生成を抑えやすくなる範囲の改善に留まる）。
  - **状態境界とチャンク分割の設計**: 状態責務の整理や [AppModals.tsx](../../../src/components/modal/AppModals.tsx) での遅延ロード境界の維持は、ランタイムに関わらず設計上の配慮が必要になる。

## 検討メモ・課題

- **保留理由**:
  - 現行の React 19 実装（主要モーダルは [AppModals.tsx](../../../src/components/modal/AppModals.tsx) で `lazy` / `Suspense` 分割済み）で実運用上の機能・性能面の支障が出ておらず、UI 層全体（`src/App.tsx`・`src/hooks/`・`src/components/`）の書き換えと検証コストに見合う緊急性がないため。
  - テスト基盤として `e2e/` の Playwright E2E テストや純粋ロジック・フックユーティリティの単体テストはあるものの、UI コンポーネント単体の自動テストは存在せず、`useEffect` / `useLayoutEffect` / `useRef` に依存したモーダル・Masonry・フォーカス制御・スクロールロックの全面移行リスクが高いため。
- **再検討の条件**:
  - 初期バンドルサイズの削減が明確な課題になった場合、または `App.tsx` / `useNotes.ts` の構造刷新を伴うメジャーアップデート（v2 相当）を実施する場合。

## 移行スコープ・技術方針（再検討時の参照用）

- **ビルド・TypeScript 設定**:
  - `@vitejs/plugin-react` を `vite-plugin-solid` へ置き換え、[vite.config.ts](../../../vite.config.ts) の `manualChunks` を調整する。
  - [tsconfig.app.json](../../../tsconfig.app.json) の `jsxImportSource` を `"solid-js"` に設定する。
- **状態管理の再設計**:
  - コンポーネント外で定義できる `createSignal` / `createStore` / `createMemo` を活用し、`App.tsx` 経由の props バケツリレーと多段 `useEffect` による連鎖更新を解消する。
  - [useNoteImage.ts](../../../src/hooks/useNoteImage.ts) のような依存配列起因の再実行リスクを排除し、`onCleanup` による明示的なリソース解放（`URL.revokeObjectURL`）へ整理する。
- **コンポーネント・組み込み API の移行**:
  - [AppModals.tsx](../../../src/components/modal/AppModals.tsx) における `Suspense` / `lazy` によるモーダル遅延ロードを SolidJS の `Suspense` / `lazy` へ移行する。
  - クラスコンポーネントの [ErrorBoundary.tsx](../../../src/components/ErrorBoundary.tsx) を SolidJS 標準の `<ErrorBoundary>` へ置き換える。
  - [MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx) や [NoteChainFocusModal.tsx](../../../src/components/modal/NoteChainFocusModal.tsx) の `useLayoutEffect`・FLIP 計測を `onMount` / `createEffect` と `<For>` による DOM 再利用ベースへ整理する。
- **エコシステム・UI ライブラリの置換**:
  - `lucide-react` → `lucide-solid`
  - [MarkdownRenderer.tsx](../../../src/components/MarkdownRenderer.tsx) は純粋 TS 層（`src/domain/markdown.ts`）の AST を受け取る薄い描画コンポーネントであるため、JSX 描画部分のみを SolidJS へ移植する（`sanitizeMarkdownUrl`、外部リンク `target="_blank" rel="noopener noreferrer"`、`onClick` の `stopPropagation` 挙動を維持する）。
- **他候補を選外とした理由**:
  - **Preact（`preact/compat`）**: サイズ削減は低リスクだが Hooks・仮想 DOM 構造の課題が残るため選外（サイズ削減のみを急ぐ場合の次点）。
  - **Hono JSX（`hono/jsx/dom`）**: Hooks + 仮想 DOM モデルが同じであり、`lucide-react` 互換レイヤーも無いため選外。
  - **Svelte 5**: JSX 資産を流用できず全コンポーネントを `.svelte` へ書き換える必要があるため選外。
  - **Vue 3（Composition API）**: ランタイム削減幅が SolidJS に劣り `.vue` への全面書き換えを伴うため選外。
  - **Lit / Vanilla TS**: 複雑なモーダル・Masonry・Markdown 描画の DOM 同期を自前実装すると保守性が低下するため選外。
