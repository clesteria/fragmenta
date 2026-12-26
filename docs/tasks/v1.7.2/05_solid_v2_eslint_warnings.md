# Task 05: SolidJS 2.0 ESLint warning 解消

## 目的

Task 04 の SolidJS 2.0 移行および `eslint-plugin-solid/configs/v2` 有効化によって発生した warning 154 件を解消し、`npm run lint` を 0 errors / 0 warnings にする。

SolidJS 2.0 移行自体の差分と切り分けることで原因追跡を容易にしつつ、ノイズに埋もれて今後の `solid/reactivity` 等の重要な警告を見落とさない状態にして v1.7.2 をリリースする。

## 要件・仕様

- **`solid/prefer-structured-class`（72 件 / 26 ファイル）**
  - テンプレート文字列・文字列結合による `class` 指定を、Solid 2.0 の配列／オブジェクト形式（例: `class={[base, { active: isActive() }]}`）へ書き換える。
  - Tailwind CSS のクラス順・条件分岐・見た目が変わらないことを確認する。
  - 対象ファイル:
    - `src/components/layout/TopActionBar.tsx` (13)
    - `src/components/modal/CardChainFocusModal.tsx` (10)
    - `src/components/layout/SidebarBuiltinFilters.tsx` (8)
    - `src/components/masonry/CardItem.tsx` (6)
    - `src/components/modal/CardBodyEditor.tsx` (4)
    - `src/components/layout/FilterBreadcrumbBar.tsx` (3)
    - `src/components/modal/CardLinksSection.tsx` (3)
    - `src/App.tsx` (2)
    - `src/components/layout/PendingSyncToast.tsx` (2)
    - `src/components/layout/Sidebar.tsx` (2)
    - `src/components/layout/SidebarTagList.tsx` (2)
    - `src/components/layout/SidebarWorkspaceSection.tsx` (2)
    - `src/components/modal/CardRelatedSection.tsx` (2)
    - `src/components/layout/BulkActionBar.tsx` (1)
    - `src/components/layout/LoadingStates.tsx` (1)
    - `src/components/layout/SidebarDeckSection.tsx` (1)
    - `src/components/layout/SidebarQuickFilters.tsx` (1)
    - `src/components/layout/StatusToast.tsx` (1)
    - `src/components/layout/TagManageBar.tsx` (1)
    - `src/components/layout/UndoToast.tsx` (1)
    - `src/components/masonry/MasonryGrid.tsx` (1)
    - `src/components/modal/CardImageSection.tsx` (1)
    - `src/components/modal/CardTagEditor.tsx` (1)
    - `src/components/modal/CardWriteModal.tsx` (1)
    - `src/components/modal/WorkspaceEditModal.tsx` (1)
    - `src/components/modal/WorkspaceModal.tsx` (1)

- **`solid/no-unused-signal`（76 件 / 12 ファイル）**
  - 単体テスト内で setter を使わずに固定値として作成している `createSignal` を、プレーンな値（または必要な場合のみ `() => value` アクセサ）へ置き換える。
  - 対象ファイル:
    - `src/stores/filtersStore.test.ts` (19)
    - `src/hooks/useNoteImage.test.ts` (12)
    - `src/stores/byosAuthStore.test.ts` (12)
    - `src/hooks/useSelectionAndTagManage.test.ts` (7)
    - `src/stores/notesStore.test.ts` (7)
    - `src/hooks/useUiFeedbackState.test.ts` (5)
    - `src/hooks/useWorkspaceOverlayFlows.test.ts` (5)
    - `src/hooks/useNotePermalink.test.ts` (3)
    - `src/stores/byosSyncStore.test.ts` (3)
    - `src/hooks/useGridFocusAndShortcuts.test.ts` (1)
    - `src/hooks/useStartupTimeout.test.ts` (1)
    - `src/stores/noteRepositoryStore.test.ts` (1)

- **`solid/reactivity`（6 件 / 3 ファイル）**
  - いずれも `createEffect` の初回実行で状態をリセットしないために `let prev*` で初期キーを保持している箇所。
  - 初期値を `null`（または未初期化センチネル）にして `createEffect` の apply 内で初回代入する、もしくは `untrack(...)` で初期値を取得する等、挙動を変えずに警告を解消する方針へ整理する。
  - 対象ファイル:
    - `src/components/modal/CardWriteModal.tsx` (3)
    - `src/components/modal/CardChainFocusModal.tsx` (2)
    - `src/components/modal/CardRelatedSection.tsx` (1)

- **ルール例外の禁止**
  - 原則として `eslint-disable` で黙らせず、コード修正で解消する。

- **後続確認（上位モデルによるコード全体のレビュー）**
  - 本タスクの warning 解消完了後、`version-close` に入る前に上位モデルでコード全体の確認を 1 回実施する。
  - 確認観点: 今回の更新（Task 04 および Task 05）によって既存の設計方針から外れた書き方が混入していないか（仕様・処理自体が変わって既存方針が妥当でなくなった場合を除く）、および `AGENTS.md` の規約・既存モジュールと同等の責務分離・SolidJS 2.0 の慣用法に沿っているかを確認する。

## 完了条件

- `npm run lint` が 0 errors / 0 warnings でパスすること。
- `npm run format:check` がパスすること。
- `npm test` および `npm run build` がパスすること。
- UI コンポーネントの `class` および `createEffect` に変更を加えるため、`npm run build` 後に `npx playwright test --project=blink` がパスすること。
- 上記の後続確認（上位モデルによるコード全体のレビュー）を実施し、必要な修正があれば反映済みであること。
