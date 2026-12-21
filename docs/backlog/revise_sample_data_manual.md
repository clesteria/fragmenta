# 初期サンプルデータ（マニュアル）の構成見直しと最新化

- **想定区分（目安）**: PATCH

> [!NOTE]
> `docs/backlog/omit_pinned_tags.md` および `docs/backlog/hide_selected_decks_in_sidebar.md` の実施予定がある場合、それらの反映と同じバージョン以降で実施すると `Tags` の Pin や選択済み `Deck` 表示の記述を二度書きせずに済む。

## 概要

`src/repositories/sampleData.ts` に同梱されている操作マニュアル（`wsguide` / `wssettings`）について、現行仕様・UI 構成との齟齬を解消し、マニュアルとして適切な粒度・導線に再整備する。`wsguide`（使い方・基本操作）はカード構成レベルで作り直し、`wssettings`（設定詳細・連携）は既存の Chain 構成を維持したまま文言修正・不足カード追加を行う。

## 現状と課題

- **仕様・UI 変更との齟齬（`src/repositories/sampleData.ts`）**:
  - `guide-shortcuts`（JA/EN）および `settings-theme`（JA/EN）のショートカット表記が旧キー（`b` / `l` / `t`）のまま（現行は `Shift+B` / `Shift+L` / `Shift+T`）。
  - `guide-breadcrumb`（JA/EN）が「`x` で全解除」「or Clear all」の表記になっており、Search を含む一括解除や PC の右クリックによる Deck 追加（モバイルの `Add deck` ボタン）が反映されていない。
  - `guide-bulk-sort`（JA/EN）が「各セクション右上の Sort manually」のまま（現行のソートメニューはトップバー右上に統合済み）。
- **`wsguide` のマニュアル構成上の問題**:
  - 絞り込み・除外・パンくず解除が一連の操作にもかかわらず孤立カードに分かれており、Chain で読む順が整理されていない。
  - 「手動ソート」と「一括編集」が 1 枚（`guide-bulk-sort`）に同居している。
  - Markdown 記法一覧、束ね表示（Bundle）、共有リンク（Share link / パーマリンク）、Undo トーストや削除時の扱いに関する説明カードが欠落している。
  - `guide-shortcuts` が `?` モーダルとの二重管理になっており、キー変更のたびに陳腐化する。
  - `guide-untagged` がマニュアル説明と Tag なし Card の実例を兼ねている。
  - Pinned 3 枚が Workspace・導入系に偏っており、「書く・探す・繋ぐ」という基本操作の入り口として弱い。
- **`wssettings` の不足点**:
  - GitLab 連携・S3 互換・移行/Export/Import・環境変数それぞれの Chain 構成は成立しているが、S3 書き込み設定時の定期自動同期、`VITE_DEFAULT_LOCALE` / `VITE_APP_TITLE` 等の細部、通知・同期エラー時の確認先が未記載。

## 対応方針

- **`wsguide`（使い方・基本操作）**:
  - 現行 UI 構成を前提に、カード単位の分割・Chain の通し方・Pinned の役割をイチから再設計する（JA / EN 両方）。
  - 欠落している中核機能（Markdown 記法、Bundle、Share link、Undo/削除など）の説明を追加する。
  - キー一覧の網羅的な列挙は `?` モーダルへの参照に寄せ、二重管理を避ける。
- **`wssettings`（設定詳細・連携）**:
  - 既存の Chain 構成を維持しつつ、旧キー表記等の差し替えと不足カード・記述の追加を行う（JA / EN 両方）。
- **検証**:
  - 更新後、`npm test`、`npm run build` およびサンプルデータに依存する E2E テスト（初回起動・シード表示等）を確認する。
