# Task 03: ベル通知の拡張と同期競合通知の統一

## 目的

メインカラムのスクロール領域先頭に配置されている [SyncConflictBanner.tsx](../../../src/components/layout/SyncConflictBanner.tsx) を廃止し、既存のトースト＋ベル通知欄（[notificationsStore.ts](../../../src/stores/notificationsStore.ts) / [TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx)）を拡張して同期・異常系通知をベル通知欄へ統一する。

## 要件・仕様

- **通知モデルの拡張（[notificationUtils.ts](../../../src/hooks/notificationUtils.ts) / [notificationsStore.ts](../../../src/stores/notificationsStore.ts)）**
  - トーストには見出しレベルの短いサマリのみを表示し、ベル通知欄には詳細メッセージとアクションボタンを表示できるようにする（`alsoToast` やトースト文面の分離）。
  - 通知アイテムに解決アクションボタン（ラベル・ハンドラ・無効化状態等）を紐付けられるようにする。
  - 消去不可フラグ（例：`dismissible?: boolean`、既定 `true`）を導入し、競合のように解消されるまで消すべきでない通知では個別 `Dismiss` ボタンを非表示にし、`Clear all` の対象からも除外する（状態解消時に `clearNotificationByKey` で自動削除する）。
- **ベル通知 UI の拡張（[TopActionBar.tsx](../../../src/components/layout/TopActionBar.tsx)）**
  - ベル通知リスト内の各アイテムでアクションボタンを描画できるようにし、`dismissible === false` のアイテムは閉じるボタンを出さないようにする。
- **同期競合通知の移行（[byosSyncStore.ts](../../../src/stores/byosSyncStore.ts) / [App.tsx](../../../src/App.tsx)）**
  - `syncConflict()` が非 `null` になった際に消去不可の永続通知（＋サマリトースト）を登録し、競合解消時またはワークスペース切替時に自動でクリアする。
  - [App.tsx](../../../src/App.tsx) から `SyncConflictBanner` の描画を削除し、不要となった [SyncConflictBanner.tsx](../../../src/components/layout/SyncConflictBanner.tsx) を整理する。
  - モーダル内の [CardWriteBanners.tsx](../../../src/components/modal/CardWriteBanners.tsx) や [WorkspaceModal.tsx](../../../src/components/modal/WorkspaceModal.tsx) の `ConflictBanner` は維持する。
- **テスト整備**
  - `notificationUtils` / `notificationsStore` / `byosSyncStore` の単体テストに、消去不可通知の `Dismiss` / `Clear all` 除外と自動消去、競合通知ライフサイクルのテストを追加する。

## 完了条件

- メイン画面で同期競合が発生した際、スクロール位置に関わらずトーストでサマリ通知され、ベル通知欄から詳細確認および `Load latest` / `Overwrite with local` を実行できること。
- 競合通知が `Dismiss` / `Clear all` で誤消去されず、競合解消時またはワークスペース切替時に自動削除されること。
- `npm test` および `npm run build` がパスすること。
