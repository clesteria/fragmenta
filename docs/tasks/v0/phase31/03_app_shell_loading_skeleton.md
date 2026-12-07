# Task 03: App Shell スケルトンによる初期ロード真っ白表示の解消

## 目的

ページリロード直後から JS バンドル読込・初期化完了まで画面が真っ白になる時間（約 1 秒前後）を解消し、既に存在するメイン領域のデータ読込中スケルトン（[NotesLoadingSkeleton](../../../../src/components/layout/LoadingStates.tsx)）へシームレスに繋がる初期表示を提供する。

## 設計判断（スピナーではなく App Shell スケルトンを採用する理由）

- **レイアウト連続性の維持**: 画面中央に単一スピナーを表示する方式では、「① スピナー → ② サイドバー＋ヘッダー＋カードスケルトン（`NotesLoadingSkeleton`）→ ③ 実データ」の 2 段階で画面全体が大きく切り替わり、視覚的なジャンプが生じる。App Shell スケルトン（サイドバー枠＋上部バー枠＋メインカード枠）を初期 HTML 側に配置することで、JS 起動後の `Sidebar` / `TopActionBar`＋`NotesLoadingSkeleton` への遷移が連続的になり、切り替え時のガタつき・ちらつきを抑えられる。
- **既存テーマ初期化・CSP との整合性**: 本番ビルドは CSP で `'unsafe-inline'` を禁止しているが、すでに [vite.config.ts](../../../../vite.config.ts) により `public/theme-init.js` が `<head>` で同期読み込みされており、かつ外部 CSS（`index.css`）の Tailwind ユーティリティクラス（`bg-th-bg`, `bg-th-surface`, `animate-pulse` 等）は初期 HTML 内の要素にもそのまま適用される。インライン `<style>` / `<script>` を増やさずにライト／ダーク両テーマ対応のスケルトンを描画できる。

## 要件・仕様

- **1. 初期 HTML（[index.html](../../../../index.html)）への App Shell スケルトン配置**
  - `<div id="root">` 内に、JS 起動前に表示される最小限の App Shell スケルトン（PC 幅での左サイドバー枠 `md:w-64`＋上部アクションバー枠＋メイン領域のカードスケルトン数枚）を配置する。
  - 二重管理の保守コストを抑えるため、実データの細かい UI（タグ一覧やボタン群）は再現せず、大枠のレイアウト骨格に留める。
  - 本番 CSP（`script-src 'self'; style-src 'self'`）に違反するインライン `style` 属性・`<style>`・`<script>` は使用しない。
- **2. SolidJS マウント時のクリーンな引き継ぎ（[main.tsx](../../../../src/main.tsx)）**
  - `render()` 呼び出し直前に `#root` 内の初期スケルトンを `replaceChildren()` 等でクリアしてから `<App />` をマウントし、重複描画や残存 DOM を防ぐ。
- **3. 検証・E2E との整合**
  - 既存のローディング関連テスト・E2E テスト（初期ロード待ちや要素検出）が初期スケルトンの影響で誤判定しないこと（`aria-hidden="true"` 等の適切な属性付与を含む）。

## 完了条件

- リロード直後（JS バンドル読込中）に真っ白画面ではなく App Shell スケルトンが表示され、データ読込中の `NotesLoadingSkeleton`〜実 UI へ連続的に切り替わること。
- 本番ビルド時の CSP でコンソールエラーやブロックが発生しないこと。
- `npm test`、`npm run lint`、`npm run build`、および `npm run test:e2e` がパスすること。
