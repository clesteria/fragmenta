# Task 04: 選択 UI（コンテキストメニュー / ネイティブ `<select>`）の見た目・操作統一

## 目的

アプリ内に混在しているカスタムメニュー（コンテキストメニュー形式）とネイティブ `<select>` を整理し、同種の選択 UI の見た目と操作感を統一する。`v1.9.4` で追加する UI（フォント設定モーダル等）の基準としても機能させる。

## 要件・仕様

- **現状の対象箇所（確定）**
  - ネイティブ `<select>` 利用箇所（3 箇所すべて置換）:
    - `src/components/modal/WorkspaceBasicModal.tsx`（324 行目・408 行目付近）
    - `src/components/modal/ByosConfigFields.tsx`（104 行目付近）
  - 既存メニューの項目スタイル不統一箇所（本タスクで `MenuItem` 基準 `px-3.5 py-2 text-13`・左右余白なし・角丸なし・アイコン間隔 `gap-2.5` へ統一する）:
    - `src/components/layout/SidebarWorkspaceSection.tsx`（ワークスペース選択プルダウンの各行および下部 `Workspace` ボタン、`px-2.5 py-1.5 text-xs`）
    - `src/components/layout/TopActionBar.tsx`（ソートメニュー、`px-2.5 py-1.5 text-xs`）
    - 基準となる `ContextMenu.tsx` / `WorkspaceModal.tsx` 行メニューの `MenuItem` は `px-3.5 py-2 text-13`。
- **置換先の UI 形式（確定）**
  - フォーム用の軽量な共通 Select コンポーネント（例: `src/components/ui/SelectField.tsx`）を新設してネイティブ `<select>` 3 箇所を置換する。
  - `v1.9.4` のフォント選択ピッカー（多数候補の検索付きモーダル内サブビュー・VS Code 方式）とは操作体系が異なるため別コンポーネントとし、見た目トークン（表面・選択行・`Check` アイコン）を共有する。
- **実装・規約方針**
  - カスタム選択 UI へ置換する場合、`docs/ui_semantics_conventions.md` に沿って WAI-ARIA の Select-Only Combobox パターンを採用する:
    - トリガー `<button>`: `role="combobox"`, `aria-haspopup="listbox"`, `aria-expanded`（`'true'` / `'false'`）, `aria-controls`, 既存の `<label for={id}>` と紐付く `id` を付与し、`getByLabel` / `getByRole('combobox')` の双方で一意に取得可能にする。
    - 候補リスト: `role="listbox"`, 各候補ボタンに `role="option"` と `aria-selected`（`'true'` / `'false'`）。
  - モーダル内のスクロール領域（`DialogShell`）でポップアップが見切れないよう、`Portal`（`document.body` 直下）＋トリガー矩形計測による位置配置（下端ではみ出す場合は上側へ反転）を採用する。
  - キーボード操作・フォーカス管理: `ArrowDown` / `ArrowUp` / `Home` / `End` で非 `disabled` 候補を移動（`disabled` 候補はスキップ。ホバー時の `onMouseEnter` も `!opt.disabled` のみハイライトしキーボード側と一貫させる）、`Enter` / `Space` で開閉・確定、`Escape` でモーダル本体を閉じずにポップアップのみ閉じてトリガーへフォーカス復帰、`Tab` / 外側クリックで閉じる。外側クリックと `Escape` 閉じには既存の `useDismissableLayer`（キャプチャフェーズで `Escape` を消費し `useModalEscape` への伝播を抑止、`ignoreRefs` でトリガー要素を除外）を利用する。
  - 見た目は既存の `MENU_SURFACE_CLASS`（`src/components/ui/ContextMenu.tsx`）・`FIELD_INPUT_CLASS`・テーマ変数（`th-*`）・`Check` / `ChevronDown` アイコン（`aria-hidden="true"`）に揃える。
  - SolidJS 2.0 規約（props を分割代入しない、`createEffect(compute, apply)` でのリスナー・Observer cleanup 等）に従う。
- **テスト**
  - 新設する共通選択コンポーネントのキーボード移動インデックス計算・ポップアップ反転位置計算等の純粋ロジックを単体テスト（Vitest・Node 環境）で検証する。
  - 実 DOM の開閉・選択・ARIA 属性・キーボード操作（`ArrowDown` / `ArrowUp` / `Home` / `End` / `Enter` / `Space` / `Tab`）・外側クリック閉じ・Escape 閉じ・フォーカス復帰は E2E テスト（Playwright）で検証する。
  - ネイティブ `<select>` 前提（`selectOption` / `toHaveValue`）となっている既存 E2E テスト（`e2e/byos-mock.spec.ts`、`e2e/tauri-s3.spec.ts`、`e2e/modals-and-shortcuts.spec.ts`）を、意味ベースロケータ（`getByRole('combobox')` / `getByRole('option')` 等）へ更新してパスすることを確認する。

## 完了条件

- 対象とした選択 UI の見た目と操作感が統一され、キーボード操作・Escape 閉じ・フォーカス管理が正常に動作すること。
- `docs/ui_semantics_conventions.md` に沿った HTML / ARIA 属性が付与され、E2E テストが意味ベースロケータでパスすること。
- `npm run format:check`、`npm run lint`（または `npx eslint <変更対象>`）、`npm test`、および `npm run build` がパスすること。
- モーダル UI と関連 E2E を変更するため、`npm run build` 後に影響範囲の `--project=blink` E2E がパスすること。
