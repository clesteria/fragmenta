# Task 04: 起動ローディングの全画面スピナー化とタイムアウト時設定導線

## 目的

[index.html](../../../index.html) の初期 App Shell スケルトンと SolidJS マウント後の [NotesLoadingSkeleton](../../../src/components/layout/LoadingStates.tsx) を廃止し、付箋ロード完了まで全画面ローディング表示へ一本化する。あわせて、一定時間内に起動が完了しない場合の設定呼び出しダイアログを追加する。

## 要件・仕様

- **全画面ローディング表示への一本化**
  - `index.html` 側の初期 App Shell スケルトン（[phase31 Task 03](../v0/phase31/03_app_shell_loading_skeleton.md)）および SolidJS マウント後の `NotesLoadingSkeleton`（[LoadingStates.tsx](../../../src/components/layout/LoadingStates.tsx) / [loadingStateUtils.ts](../../../src/components/layout/loadingStateUtils.ts)）を廃止する。
  - 初期〜付箋ロード完了までの表示および `PermalinkLoadingOverlay` を、黒背景で統一した全画面ローディング表示（右下の `Now Loading...` 的なインジケータ、画面横幅の 1/4〜1/3 程度を占める視認性の高いサイズ）へ統一し、ロード中に未確定状態の `Sidebar` 等が露出しないようにする。
  - 全画面ローディングから本画面へ遷移する際はフェードアウトさせ、ライトテーマ時を含めて切り替わり時の点滅を防ぐ。
  - 発動条件はブラウザリロード直後やワークスペース切り替え時など表示すべき付箋データが未ロードの状態（`notes().length === 0` かつロード／同期中）とし、すでに付箋が表示されている状態でのバックグラウンド同期時には全画面で覆わない。
- **起動タイムアウト時の設定呼び出し導線**
  - 起動直後から付箋ロード完了までを一元的に監視するタイムアウトを設け、規定時間内に正常起動へ至らない場合はストレージ設定モーダルやリトライ・ローカル続行を呼び出せるダイアログを提示する。

## 完了条件

- 初期ロードから付箋ロード完了まで画面レイアウトのガタつきや仮状態サイドバーの露出がなく、一貫した全画面ローディングが表示されること。
- タイムアウト経過時に設定変更・リトライ等を行える導線が表示され、操作不能に陥らないこと。
- 関連するユニットテスト・E2E テストが追従し、`npm test`、`npm run lint`、および `npm run build` がパスすること。
