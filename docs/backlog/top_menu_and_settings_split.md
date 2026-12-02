# 右上メニューの整理と統合設定モーダルの分割

## 概要

右上アクションメニュー（`src/components/layout/TopActionBar.tsx`）の導線と見た目を整理し、統合設定モーダル（`src/components/modal/SettingsModal.tsx`）を用途別の UI（メニュー内直接操作・保存先設定モーダル・アプリ情報モーダル・免責モーダル）へ分割する。

## 現状と課題

- `src/components/layout/TopActionBar.tsx` のメニューボタン（`Menu`）に枠線があり、左側のモバイルメニューボタン（枠なし）とトーンが揃っていない。
- メニュー内の先頭アイコンが「連結付箋を束ねる」と「設定」にのみ付いており、他の項目と統一されていない。
- メニュー下部の `storageStatusLabel` と同期ボタンの並びが他のメニュー項目と乖離しており、設定モーダルへの導線も「設定」1つに集約されている。
- `src/components/modal/SettingsModal.tsx` に単発コマンド（データ）、保存確認付きフォーム（保存先・外部連携）、静的情報（アプリ情報・免責）が混在しており、確定チェックボタンや破棄確認ダイアログが `storage` タブ専用になっている。

## 対応方針

- **右上メニュー自体の整理**（`src/components/layout/TopActionBar.tsx`）
  - メニューアイコンボタンの枠線を削除する。
  - メニュー各項目の先頭アイコンを外して揃える。
  - 一番上に「このアプリについて」を配置し（macOS の作法に準拠）、区切り線を挟んで他の項目を並べる。
- **インポート・エクスポートのメニュー統合**（`src/components/modal/SettingsGeneralTab.tsx` 相当）
  - 右上メニュー内にエクスポート（`ZIP` / `JSON`）およびインポートの操作を配置する（表示・テーマと合わせた UI 形式）。
  - インポート時の 3 択確認ダイアログとエラー表示は独立コンポーネント等へ切り出す。
- **保存先・外部連携モーダルへの分離**（`src/components/modal/SettingsStorageTab.tsx`）
  - 右上メニューの連携状態表示の右端に歯車アイコンボタンを置き、専用モーダルを呼び出す。
  - モーダル内では「保存先」と「プロバイダ」を 1 つのプルダウン（`ローカル` / `GitLab` / `S3 互換`）に統合する。
  - `ローカル` 選択時は `localStorage` / `IndexedDB` に保存される旨と関連する免責事項を表示する。
  - `src/domain/disclaimer.ts` の「データの保全と無保証（AS IS）」後半（データ消失リスク・定期バックアップ推奨）および外部連携関連の免責は、見出しなしの箇条書きとして本モーダル側へ統合する。
- **アプリ情報モーダルと免責モーダルの分離**（`src/components/modal/SettingsAboutTab.tsx`, `src/components/modal/SettingsDisclaimerTab.tsx`）
  - 「このアプリについて」モーダルに `public/favicon.svg` をロゴとして表示する。
  - サードパーティライセンスのインライン `<pre>` 表示と `fetch` 処理を廃止し、`./THIRD-PARTY-LICENSES.txt` へのリンクのみにする。
  - モーダル右下に「免責」「サードパーティライセンス」のリンクを改行なしで並べ、「免責」から独立した免責モーダルを開く（「データの保全と無保証（AS IS）」前半等のアプリ全体に関わる内容を表示）。
- **テスト・サンプルデータの整合**
  - `src/domain/disclaimer.ts` の構造変更に伴う `src/domain/disclaimer.test.ts` の更新、および `src/repositories/sampleData.ts` の設定操作マニュアル記述の追従を行う。
