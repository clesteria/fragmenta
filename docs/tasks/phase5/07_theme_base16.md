# Task 07: カラーテーマの Base16 化・カスタムテーマ読み込み

## 目的

現在の One Light / One Dark Pro 固定配色から、CSS カスタムプロパティを基盤とした Base16 互換のテーマシステムへ移行し、任意のカラースキームを読み込んで適用できるようにする。

## 要件・仕様

- **テーマ選択の 4 択構成と OS 明暗連動**
  - テーマ設定を **`System`・`Dark`・`Light`・`Custom`** の 4 択とする。
  - OS の明暗連動（`System`）および標準明暗テーマ（`Light` / `Dark`）は初期設定の One Light / One Dark に対してのみ機能し、`Custom` 選択時はユーザーが入力した 1 つの Base16 スキームで固定適用する。
- **CSS カスタムプロパティへの集約と `noteColors` マッピング**
  - 各コンポーネントに直書きされている Hex カラーおよび `dark:` クラスをセマンティックな CSS 変数へ集約する。
  - Base16（`base00`〜`base0F`）に含まれない派生色（ボタン上文字色・ホバー背景・選択ハイライト等）のコントラスト補完ルールを実装する。
  - `noteColors.ts` の付箋 7 色については Base16 準拠として `base08`〜`base0E`（実色 5 種）および `base03` / `base04`（無彩色 2 種）へのマッピングを基本とし、視認性・識別性を確認して調整する。
- **カスタムテーマ入力形式・永続化・FOUC 防止**
  - 外部 YAML パーサライブラリを追加せず、**フラットな Base16 JSON** および **既存公開 Base16 YAML テキスト（`scheme` と `base00`〜`base0F` 行の軽量パース）** の両方をコピペ／ファイル読み込みで取り込めるようにする。
  - 設定モーダル（`SettingsModal.tsx`）に読み込み・プレビュー・リセット UI を追加し、`localStorage` 永続化および `index.html` / `theme-init.js` での FOUC 防止に対応する。

## エッジケース・制約

- CSP（`'self'`）および FOUC 防止の制約を壊さないこと。
- 初期テーマ（`System` / `Light` / `Dark`）選択時は従来の One Light / One Dark Pro 相当の見た目が維持されること。

## 完了条件

- 4 択（`System / Dark / Light / Custom`）の切り替えと Base16 スキームの読み込みが全画面へ破綻なく適用され、リロード後も FOUC なく維持されること。
