# 起動ローディングの全画面スピナー化とタイムアウト時設定導線

## 概要

[index.html](../../index.html) の初期 App Shell スケルトンと SolidJS マウント後の [NotesLoadingSkeleton](../../src/components/layout/LoadingStates.tsx) を廃止し、付箋ロード完了まで全画面ローディング表示へ一本化する。あわせて、一定時間内に起動が完了しない場合の設定呼び出しダイアログを追加する。

## 現状と課題

- `index.html` 側の初期 App Shell スケルトン（[phase31 Task 03](../tasks/v0/phase31/03_app_shell_loading_skeleton.md)）と、`src/components/layout/LoadingStates.tsx` 側の `NotesLoadingSkeleton` で構造を二重管理している。
- SolidJS マウント後、`shouldShowNotesLoading`（[loadingStateUtils.ts](../../src/components/layout/loadingStateUtils.ts)）が `true` の間はメイン領域のみスケルトンになり、`Sidebar` 側が「デフォルト」ワークスペースかつデッキ・タグ空の仮状態で露出する。
- 全画面ロードへ単純移行した場合、BYOS 同期の停滞や IndexedDB 障害時に設定画面へ到達できず操作不能になる恐れがある。

## 対応方針

- `index.html` および SolidJS 側の初期〜付箋ロード完了までの表示を、テーマ背景（`bg-th-bg` 等）に追従した全画面ローディング表示（右下の `Now Loading...` 的なインジケータ等）へ統一する。
- 起動直後から付箋ロード完了までを一元的に監視するタイムアウトを設け、規定時間内に正常起動へ至らない場合はストレージ設定モーダルやリトライ・ローカル続行を呼び出せるダイアログを提示する。
- 関連する既存のローディング表示ユニットテスト・E2E テストを追従させる。
