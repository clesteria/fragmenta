# Task 02: 初期サンプルデータ（マニュアル）の構成見直しと最新化

## 目的

`src/repositories/sampleData.ts` に同梱されている操作マニュアル（`wsguide` / `wssettings`）の現行仕様・UI 構成との齟齬を解消し、マニュアルとして適切な粒度・導線に再整備する。

## 要件・仕様

- **解消すべき仕様・UI 変更との齟齬（`src/repositories/sampleData.ts`）**
  - `guide-shortcuts`（JA/EN）および `settings-theme`（JA/EN）のショートカット表記を現行キー（`Shift+B` / `Shift+L` / `Shift+T`）に更新する。
  - `guide-breadcrumb`（JA/EN）の「`x` で全解除」「or Clear all」表記を、Search を含む一括解除や PC の右クリックによる Deck 追加（モバイルの `Add deck` ボタン）を反映した記述に更新する。
  - `guide-bulk-sort`（JA/EN）の「各セクション右上の Sort manually」表記を、トップバー右上に統合済みのソートメニューを反映した記述に更新する。
- **`wsguide`（使い方・基本操作）の再設計（JA / EN）**
  - 現行 UI 構成を前提に、カード単位の分割・Chain の通し方・Pinned の役割をイチから再設計する（孤立している絞り込み・除外・パンくず解除の Chain 化、手動ソートと一括編集の分離、`guide-untagged` の説明と実例の整理、Pinned 3 枚の見直し）。
  - 欠落している中核機能（Markdown 記法一覧、束ね表示 / Bundle、共有リンク / Share link・パーマリンク、Undo トーストや削除時の扱い）の説明カードを追加する。
  - キー一覧の網羅的な列挙は `?` モーダルへの参照に寄せ、二重管理を避ける。
- **`wssettings`（設定詳細・連携）の更新（JA / EN）**
  - 既存の Chain 構成を維持しつつ、旧キー表記等の差し替えと不足カード・記述（S3 書き込み設定時の定期自動同期、`VITE_DEFAULT_LOCALE` / `VITE_APP_TITLE` 等の細部、通知・同期エラー時の確認先）を追加する。
- **対象範囲・既存制約**
  - 変更対象は `wsguide` および `wssettings` のみとし、`wslog` は対象外とする。
  - 全カードで 1 枚あたり 256 文字制限および `next_note_ids` 等の参照整合性を維持する（`src/repositories/localNoteRepository.test.ts` の検査対象）。
  - `src/repositories/localNoteRepository.test.ts` の初期ロケール検証で `wsguide` の本文文字列（`'fragmenta Core Concepts'` / `'fragmenta の基本概念'`）を直接アサーションしているため、`wsguide` 再設計で文言が変わる場合は同テストも合わせて更新する。
- **SKILL の見直し**
  - 作業完了後、`.agents/skills/version-close/SKILL.md` 等の関連記述が今回の実作業で注意すべき観点を網羅できているか確認し、今後のために必要な観点があれば SKILL へ反映する。

## 完了条件

- `wsguide` / `wssettings`（JA / EN）に現行 UI・ショートカット・機能との齟齬がないこと。
- `wsguide` が基本操作の導入・Chain の導線として再構成され、中核機能の説明が補完されていること。
- 256 文字制限・参照整合性および関連テスト（`localNoteRepository.test.ts` 等）が整合し、`npm test` および `npm run build` がパスすること。
- サンプルデータに依存する E2E テスト（初回起動・シード表示等）がパスすること。
- 実作業の観点を踏まえた SKILL 見直しが完了していること（必要な場合は反映済みであること）。
