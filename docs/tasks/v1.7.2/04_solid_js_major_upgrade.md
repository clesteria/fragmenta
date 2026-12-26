# Task 04: `solid-js` のメジャーバージョン更新（1.x → 2.x）

## 目的

ランタイム依存である `solid-js` および関連エコシステムを `1.x` 系から `2.x` 系へ移行し、保守継続性とリアクティブ実行基盤の更新を行う。

## 要件・仕様

- **前提条件**
  - [Task 02](./02_vite_major_upgrade.md)（`vite` 8.x 移行）が完了していること。
- **パッケージ構成の移行**
  - `solid-js`: `^1.9.20` → `^2.0.6`
  - `@solidjs/web`: `^2.0.6` を追加し、`solid-js/web` からの import（4 ファイル: `src/components/layout/TopActionBar.tsx`・`src/components/ui/ContextMenu.tsx`・`src/components/workspaceIcons.tsx`・`src/main.tsx`）を `@solidjs/web` へ移行する。
  - `vite-plugin-solid` → `@solidjs/vite-plugin`（`^3.0.1`）へ差し替え、`vite.config.ts` の import を更新する。
  - `lucide-solid` → `@lucide/solid`（`^1.96.0`）へ差し替え、`src/` 内の import を更新する。
  - `eslint.config.js` を `eslint-plugin-solid/configs/v2` へ切り替え、純粋 TS 層のレイヤ分離ルール（`no-restricted-imports`）の禁止パターンに `@solidjs/web`（および必要に応じて `@solidjs/*`）を追加する。
  - `scripts/thirdPartyLicenses.test.ts` の `Package: lucide-solid@` 検証を `@lucide/solid@` へ更新する（あわせて `@solidjs/web@` の抽出確認を追加する）。
- **破壊的変更への追従**
  - `eslint-plugin-solid/configs/v2` の指摘および公式移行ガイドに沿って、ストア・コンポーネント・フック・単体テストを追従する。
    - `<For>` 子関数の accessor 化（`item()` / `i()`）、`<Index>` 廃止等
    - `createEffect` の compute / apply 2 引数分割
    - 廃止・改名 API（`onMount` / `batch` / `mergeProps` 等）の置き換え
    - `src/stores/notesStore.ts` の `solid-js/store`（`createStore` / `reconcile` / `unwrap`）の import 元および 2.0 挙動変更への追従
    - `vite.config.ts` のチャンク分割条件（`vendor-solid` / `vendor-icons`）を `@solidjs/web` / `@lucide/solid` にも整合させる。
- **ドキュメント・規約の同期**
  - `AGENTS.md` 内の SolidJS 実装規約のうち 2.x の仕様と乖離する箇所（`<For>` / `mergeProps` 等）を更新する。
  - 移行前後のベンチマーク（`npm run bench:unit` / 必要に応じ `npm run bench:e2e`）で著しい性能劣化がないことを確認する。

## 完了条件

- `solid-js` 2.x および `@solidjs/web` / `@solidjs/vite-plugin` / `@lucide/solid` への移行が完了し、旧パッケージ（`vite-plugin-solid` / `lucide-solid`）が依存から除去されていること。
- `npm run format:check`・`npm test`・`npm run lint`・`npm run build` がパスすること。
- `npm run build` 後の `dist/` で `npx playwright test --project=blink` がパスし、描画・状態更新に回帰がないこと。
