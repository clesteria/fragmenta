# Task 06: eslint-plugin-jsx-a11y の導入と SolidJS 向け a11y Lint 設定

## 目的

[ui_semantics_conventions.md](../../../docs/ui_semantics_conventions.md) 第8章の静的解析要件を担保するため、`eslint-plugin-jsx-a11y` を導入し、WAI-ARIA 仕様レベルの構文・ロール適合違反（許可されていないロールへの `aria-*` 付与、必須 ARIA 属性の欠落等）を `npm run lint` で機械的に検知できる状態にする。

## 要件・仕様

- **依存追加と ESLint 10 互換対応（[package.json](../../../package.json)）**
  - `eslint-plugin-jsx-a11y` を `devDependencies` に追加する。
  - ESLint v10（`^10.16.0`）との `peerDependencies` 競合が発生する場合は、`overrides` 等で解消してインストール・実行を成立させる。
- **ESLint 設定の追加（[eslint.config.js](../../../eslint.config.js)）**
  - `src/**/*.{ts,tsx}` 対象に `jsxA11y.flatConfigs.recommended` を組み込む。
  - SolidJS の JSX 属性仕様（`for` 等）に合わせ、`settings['jsx-a11y'].attributes.for` に `['htmlFor', 'for']` を設定して誤検知を防止する。
  - 第8章の方針に基づき、独自の論理フォーカス／キーボード操作体系や範囲選択を伴うカードクリック等を阻害するイベント・キーボードハンドラ強制ルール（`jsx-a11y/no-noninteractive-element-interactions`、`jsx-a11y/click-events-have-key-events`、`jsx-a11y/no-static-element-interactions` 等）は `'off'` として対象外にする。
- **既存違反の解消**
  - Task 01〜05 完了後のコードベースに対して `npm run lint` を実行し、検知された a11y 違反があれば是正する（誤検知ルールがある場合は根拠を明記して調整する）。

## 完了条件

- `npm run lint` がエラー・警告なしでパスすること。
- `npm test`、`npm run build`、および `npx playwright test` がパスすること。
