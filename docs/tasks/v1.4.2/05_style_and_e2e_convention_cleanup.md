# Task 05: 機械的全走査で見つかったスタイル・E2E 規約違反の解消

## 目的

Task 04 の機械的全走査で検出された既存項目のうち、保守性・一貫性の改善効果が高い E2E 規約違反・Tailwind 任意値・`backdrop-blur` 不統一を解消し、レイヤ階層（`z-index`）の定義表を設計書へ明文化する。

## 要件・仕様

- **E2E 規約違反の解消（`data-testid` の付与）**
  - `e2e/filters-and-decks.spec.ts`: `> div.grid > div` を廃止し、`MasonryGrid.tsx` のカラム要素に `data-testid="masonry-column"` を付与して `getByRole('region', { name: 'Normal cards' }).getByTestId('masonry-column')` で参照する。
  - `e2e/note-crud.spec.ts`: `.locator('.notes-scroll-container')` を廃止し、スクロールコンテナ要素に `data-testid="notes-scroll-container"` を付与して `page.getByTestId('notes-scroll-container')` で参照する。
- **Tailwind 固定 `px` 任意値の標準スケール置換（`4px × N` 統一）**
  - `src/components/masonry/CardItem.tsx`
    - `mt-[8px]` → `mt-2`
    - `-translate-y-[8px]` → `-translate-y-2`、`group-hover:-translate-y-[24px]` → `group-hover:-translate-y-6`、`motion-reduce:group-hover:-translate-y-[8px]` → `motion-reduce:group-hover:-translate-y-2`
    - `-translate-y-[4px]` → `-translate-y-1`、`group-hover:-translate-y-[12px]` → `group-hover:-translate-y-3`、`motion-reduce:group-hover:-translate-y-[4px]` → `motion-reduce:group-hover:-translate-y-1`
    - `-inset-[2px]` → `-inset-0.5`、`rounded-[4px]` → `rounded-sm`
  - `src/components/modal/CardChainFocusModal.tsx`
    - `left-[14px]` → `left-3.5`、`left-[28px]` → `left-7`、`sm:left-[32px]` → `sm:left-8`
    - `border-l-[8px]` → `border-l-8`
    - `-inset-[2px]` → `-inset-0.5`
    - `w-[560px]` → `w-140`、`xl:w-[660px]` → `xl:w-165`
  - `src/components/ui/ContextMenu.tsx`
    - `min-w-[168px]` → `min-w-42`
- **`backdrop-blur` の統一**
  - `src/components/ui/ModalOverlay.tsx` の `backdrop-blur-[2px]` を `backdrop-blur-[1px]` に統一する（多数派の `LoadingStates.tsx`, `Sidebar.tsx`, `CardChainFocusModal.tsx` に合わせる）。
- **レイヤ階層（`z-index`）定義表の明文化**
  - 既存の `z-*` / `z-[60]` / `z-[70]` / `z-[71]` の値は変更せず、`docs/design_spec.md` の `## UI/UX レイアウト仕様` 配下に重なり順の定義表を追加する（`design_spec.md` の分割は行わない）。
- **既存 ESLint 警告の解消（`solid/reactivity`）**
  - `src/App.tsx` の `onUpdateWorkspace` にインラインで渡していた `async` コールバックを `handleUpdateWorkspace` へ切り出し、JSX prop へ参照渡しする（挙動・型・リアクティブ追跡は不変）。
- **現状維持（本タスクで変更しないもの）**
  - 色直書き（`rgba(0, 0, 0, ...)` の動的透過度オーバーレイ 3 件）
  - ビューポート相対・`calc()` 系の Tailwind 任意値
  - 標準スケールに無い単発の幾何調整値（`border-l-[6px]`, `translate-x-[18px]`, `inset-x-[17px]`, `inset-x-[10px]`, `border-y-[5px]`, `left-[17px]`, `border-x-[6px]`, `border-t-[9px]`）

## 完了条件

- `npm run lint` でエラー・警告ともに 0 件になっていること。
- 対象の固定 `px` 任意値が標準スケールへ置換され、`backdrop-blur-[1px]` に統一されていること。
- `docs/design_spec.md` にレイヤ階層（`z-index`）定義表が追加されていること。
- `npm test` および `npm run build` がパスすること。
