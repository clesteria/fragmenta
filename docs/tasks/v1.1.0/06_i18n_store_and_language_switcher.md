# Task 06: 軽量辞書ヘルパーと言語切り替え UI の実装

## 目的

外部ライブラリを追加せず、レイヤ分離規約（`src/domain/` は `solid-js` 非依存）を満たす純粋 TypeScript の軽量 i18n 辞書基盤・言語設定ストア・`TopActionBar` 上の JP/EN 切り替え UI を実装する。

## 要件・仕様

- **純粋 TypeScript 辞書ヘルパー（`src/domain/`）**
  - 対応言語型（`'en' | 'ja'`）およびデフォルト言語解決（`VITE_DEFAULT_LOCALE` 環境変数によるビルド時初期値指定を含む）を純粋 TypeScript で実装する。
  - `localStorage` 未保存時の解決順は `VITE_DEFAULT_LOCALE`（`'en' | 'ja'`） → `navigator.language`（`ja` 系なら `'ja'`、それ以外は `'en'`） → `'en'` とする。
  - 型安全な辞書定義・取得ヘルパーを用意し、未翻訳キーがコンパイル時に検知できる構造にする。
- **言語設定ストア（`src/stores/`）**
  - 選択中言語を `createSignal` で管理し、`localStorage` 等へ永続化するストアを実装する（`createRoot` を用いた単体テストを整備する）。
- **言語切り替え UI（`TopActionBar.tsx`）**
  - [TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx) の設定メニュー内（`Theme` と同列）に言語切り替え UI（ラベル: `Language`、選択肢: `EN` / `JA`、`aria-label`: `English` / `Japanese`）を配置する。
  - UI ラベル自体は英語固定（Sentence case）とし、`aria-pressed` 等の標準属性と `e2e/` から検証可能な構造を持たせる。

## 完了条件

- `src/domain/` に `solid-js` 依存を持ち込まずに言語解決・辞書ヘルパーが実装されていること。
- 言語切り替えの設定がリロード後も保持され、`VITE_DEFAULT_LOCALE` と `navigator.language` による初期値解決が機能すること。
- `npm test` および `npm run build` がパスすること。
