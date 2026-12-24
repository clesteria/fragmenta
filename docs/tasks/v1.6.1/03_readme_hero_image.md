# Task 03: README のヒーロー画像化とテーブルレイアウト廃止

## 目的

`README.adoc` / `README_ja.adoc` のスクリーンショット配置で用いている AsciiDoc テーブル（`<table>`）を廃止し、PC・モバイル画面を 1 枚のデバイスモックアップ風ヒーロー画像（`docs/assets/readme-hero.webp`）として自動合成・掲載することで、GitHub / Radicle を問わず一貫した表示と妥当なマークアップを両立する。

## 要件・仕様

- **対象外（見送り方針）**
  - `public/favicon.svg` のアプリアイコン表示: 装飾目的であり、AsciiDoc の文書ヘッダ（`= fragmenta`）制約を抱え込むメリットが薄いため見送る。
  - shields.io バッジ追加およびライセンス表記の移動: 静的情報に対する外部サービス依存・二重管理を避けるため見送り、最下部の `== License` / `== ライセンス` を維持する。
  - AsciiDoc からの移行: Radicle を主体として GitHub 固有機能への依存を減らす意図があるため、`README.adoc` / `README_ja.adoc` は AsciiDoc のまま維持する。
- **ヒーロー画像合成の追加**（`scripts/captureReadmeScreenshots.ts`）
  - 既存の Playwright + `<canvas>` 合成処理（`composeSplitImage`）を拡張し、`desktop` と `mobile` のライト／ダーク斜め分割画像を 1 枚の透過背景 WebP（`docs/assets/readme-hero.webp`）に合成する関数を追加する。追加パッケージは導入しない。
  - **PC 側**: 角丸クリップ＋薄い枠線＋ドロップシャドウを付与する。OS 非依存の見た目とするため、特定 OS 固有のウィンドウ装飾（赤黄緑ボタン等）は原則付けない。
  - **モバイル側**: PC 画面の右下にオーバーラップ配置し、端末風ベゼル（角丸枠）＋ドロップシャドウを付与する。
  - オーバーラップ量・サイズ比・境界コントラストは生成画像を目視確認して調整する。
  - 単体画像（`docs/assets/readme-desktop.webp` / `docs/assets/readme-mobile.webp`）は廃止し、`docs/assets/readme-hero.webp` に一本化する。
- **README 更新**（`README.adoc` / `README_ja.adoc`）
  - `[cols="78a,22a", frame=none, grid=none]` によるテーブル記法（`|===`）を廃止し、単一の `image::docs/assets/readme-hero.webp[...]` に置き換える。
  - 日英で同一のヒーロー画像を共用し、`alt` テキストのみ各 README の言語に合わせる。
- **運用スキルの同期**
  - `.agents/skills/version-close/SKILL.md` に記載されたスクリーンショット出力ファイル名を `docs/assets/readme-hero.webp` へ更新し、ヒーロー画像の点検観点（オーバーラップ位置・ベゼル・シャドウ・透過背景）を必要に応じて補足する。

## 完了条件

- `npm run screenshot:readme` で透過背景の `docs/assets/readme-hero.webp`（PC＋モバイルのデバイスモックアップ合成）が再現可能に生成されること。
- 生成画像を目視確認し、テキスト抽象化バー・`/` 境界・アイコン色・デバイス枠・シャドウ・オーバーラップ位置に崩れがないこと。
- `README.adoc` / `README_ja.adoc` からテーブル記法（`|===`）が除去され、`docs/assets/readme-hero.webp` が掲載されていること。
- 不要となった `docs/assets/readme-desktop.webp` / `docs/assets/readme-mobile.webp` が削除されていること。
- `.agents/skills/version-close/SKILL.md` の画像パス記述が同期されていること。
- `npm test` および `npm run build` がパスすること。
