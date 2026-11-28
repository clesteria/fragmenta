# Task 02: モーダル共通基盤（Escape スタック・背景オーバーレイ）の整備

## 目的

9 つのモーダルコンポーネントおよびサブダイアログに個別実装されている `Escape` キー閉じ処理と背景オーバーレイを共通基盤へ統合し、二重モーダル以上の重なりでも安全に最前面のみを閉じられる状態と見た目の統一を実現する。

## 要件・仕様

- **モーダルスタックによる `Escape` キー制御の共通化**
  - アクティブなモーダル／ダイアログをスタック（または最前面判定付き登録）で管理し、`Escape` キー押下時は **常に最前面のモーダルのみ** が閉じるようにする。
  - 二重モーダル・多重ダイアログ（例: `WorkspaceModal` → `WorkspaceEditModal`、親モーダル → `ConfirmDialog`、`NoteDetailModal` → `ImageLightboxModal` 等）で `Escape` を押した際、背面モーダルまで一気に閉じないことを保証する。
  - `NoteChainFocusModal`（付箋強調表示）や `NoteDetailModal` 内で関連付箋・繋がる付箋へ移動する操作は同一モーダルインスタンス内の表示切替であり、モーダルスタックは積まれない前提を維持する。
  - 各モーダルでばらついていたキャプチャ／バブリングフェーズの違いや手書きガード（`editModalState !== null` 等）を整理する。
- **背景オーバーレイ共通ラッパー（`ModalOverlay` 等）の導入**
  - `ConfirmDialog`、`WorkspaceEditModal`、`DeckModal`、`NoteSortOrderModal`、`NoteDetailModal`、`NoteChainFocusModal`、`SettingsModal`、`WorkspaceModal`、`ImageLightboxModal`、`RemoteMigrationModal` の `fixed inset-0` 背景オーバーレイを共通コンポーネントへ置き換える。
  - 通常のモーダル背景（濃さ・`backdrop-blur`）とライトボックス用の濃い背景など、必要なバリエーションを明示的な props で制御できるようにする。
  - `SettingsModal.tsx` 内の 3 択サブダイアログ（インポートデータの反映先選択）も共通オーバーレイ・`Escape` スタック管理の対象に含める。

## 完了条件

- すべてのモーダル・ダイアログで背景オーバーレイのスタイルと `Escape` キー挙動が統一されていること。
- 二重モーダル表示中に `Escape` キーを押下した際、最前面のモーダルのみが閉じ、背面モーダルが維持されること。
- モーダルスタック／`Escape` 制御に関する単体テストが追加・通過していること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
