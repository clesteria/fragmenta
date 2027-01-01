# モーダル・フォーム内インラインエラーバナーのトースト移行

- **想定区分（目安）**: PATCH

## 概要

各モーダル・フォーム内に配置されている単一エラー／警告バナー（`StatusBanner`）を、`StatusToast` へ一括で移行する。レイアウトズレとスクロール位置による見落としを防ぎ、エラー・警告表示ルートを単一の `StatusToast`（＋必要に応じて `Notifications` ベル併用）へ統一する。

> [!NOTE]
> `persistent_error_and_warning_notifications.md` と同じトースト・通知基盤を使うが、対象箇所の性質（モーダル内フォーム操作エラー）と規模が異なるため別ファイルで管理する。タスク化時の分割有無はその時点で判断する。

## 現状と課題

以下の 9 箇所は `StatusBanner` がフォーム先頭・スクロール領域内・エディタ直下に出るため、エラー／警告発生時にコンテンツ全体が押し下げられたり、スクロール位置によっては画面外に出て見落としたりする。

- `src/components/modal/PublicAuthModal.tsx`（公開モード認証エラー / `danger`）
- `src/components/modal/WorkspaceSwitchConfirmModal.tsx`（切替時の保存・破棄エラー / `danger`）
- `src/components/modal/WorkspaceBasicModal.tsx`（Workspace 基本設定のエラー / `danger`）
- `src/components/modal/WorkspaceRemoteModal.tsx`（リモート設定・接続エラー / `danger`）
- `src/components/modal/WorkspaceModal.tsx`（Workspace 作成・操作エラー / `danger`）
- `src/components/modal/DeckModal.tsx`（Deck 作成・更新エラー / `danger`）
- `src/components/modal/CardWriteBanners.tsx`（`txError`: Card 保存トランザクションエラー / `danger`）
- `src/components/modal/CardImageSection.tsx`（画像操作エラー / `danger`）
- `src/components/modal/CardBodyEditor.tsx`（L128-L151: ペースト時の生テキスト上限切り詰め通知 / `warning`）

また、現行の `src/components/layout/StatusToast.tsx` は以下の制約がある。

- 画面上部中央（`top-4 left-1/2 -translate-x-1/2`）にあるため、背の高いモーダルのヘッダー・ボタンと表示位置が競合しやすい。
- `error` / `warning` が 5.5 秒で自動消去されるため、モーダルを閉じずにエラーを読みながら修正する用途では消えてしまう。

## 対応方針

- **トースト基盤の調整（モーダル専用トーストは作らない）**:
  - `StatusToast` の表示位置を、モーダル有無で動的に動かさず、全体的にモーダルと競合しにくい固定位置へ統一する（デスクトップ幅・モバイル幅のレスポンシブ配置を整理）。
  - 自動消去せず閉じるボタン（×）を押すまで表示を維持する属性（例: `autoDismiss: false`）を `notificationsStore` / `notificationUtils` / `StatusToast` に追加する。
- **対象 9 箇所の移行**:
  - 上記 8 箇所の `StatusBanner`（`variant="danger"`）を撤去し、`showToast`（手動閉じ属性付き、必要に応じて `Notifications` ベル併用）へ切り替える。
  - `src/components/modal/CardBodyEditor.tsx`（L128-L151）のペースト切り詰め通知は通常の `warning` トーストへ切り替える。
  - `src/components/modal/CardWriteBanners.tsx` は `remove_dead_card_write_conflict_ui.md` と合わせて整理すると、残る役割は新規作成時リンク案内のみになる。
- **対象外（そのまま残すもの）**:
  - `src/components/modal/CardBodyEditor.tsx`（L53-L57）の可視文字数超過表示（入力状態と連動する表示）。
  - `src/components/modal/FontPicker.tsx` の取得エラー（`font_load_error_handling.md` で別対応）。
