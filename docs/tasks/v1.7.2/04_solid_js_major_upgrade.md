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
- **ドキュメント・規約・ベンチマーク**
  - `AGENTS.md` 内の SolidJS 実装規約のうち 2.x の仕様と乖離する箇所（`<For>` / `mergeProps` 等）を更新する。
  - 移行直前（Task 03 完了時点・`solid-js` 1.9.x）と移行後（`solid-js` 2.x）の双方で、同一環境・同一ブラウザ条件にてベンチマークを取得し、変更による変化を比較する。
    - `npm run bench:unit`: 純粋 TS 層に予期せぬ劣化がないことを確認する。
    - `npm run bench:e2e`（最低限 `--project=blink`）: 初期表示・操作レイテンシ・`JSHeapUsed`・`LayoutDuration`・`ScriptDuration`・`DOM Nodes`・`Long Tasks` を比較し、著しい性能劣化がないことを確認する（過去結果との参考比較が必要な場合は、React 19.1.0 時点の数値が残っている [docs/benchmarks.md](../../benchmarks.md) ではなく、現状最新の [docs/tasks/v1.3.3/01_baseline_benchmark.md](../v1.3.3/01_baseline_benchmark.md) を参照すること。直接の前後比較は Task 04 移行直前の実測値で行う）。
    - Task 04 完了後の計測結果（`bench:unit` / `bench:e2e`）で [docs/benchmarks.md](../../benchmarks.md) を更新し、古いベースライン記載（React 19.1.0 時点・2,000 件表記等）を現行結果へ揃える。

## 完了条件

- `solid-js` 2.x および `@solidjs/web` / `@solidjs/vite-plugin` / `@lucide/solid` への移行が完了し、旧パッケージ（`vite-plugin-solid` / `lucide-solid`）が依存から除去されていること。
- 移行直前・移行後のベンチマーク（`npm run bench:unit` および `npm run bench:e2e`）を比較し、著しい性能劣化がないことを確認できていること。
- Task 04 完了後のベンチマーク結果で [docs/benchmarks.md](../../benchmarks.md) が更新されていること。
- `npm run format:check`・`npm test`・`npm run lint`・`npm run build` がパスすること。
- `npm run build` 後の `dist/` で `npx playwright test --project=blink` がパスし、描画・状態更新に回帰がないこと。
