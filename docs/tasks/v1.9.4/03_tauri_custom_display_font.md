# Task 03: Tauri 版での表示フォント変更対応

## 目的

デスクトップ版（Tauri）限定で、アプリの表示フォントをユーザーが選択・変更できる機能を追加する。Web 版はブラウザ設定や拡張機能で変更できるため対象外とする。

## 要件・仕様

- **前提・導線**
  - [01_tauri_native_menu_bar.md](./01_tauri_native_menu_bar.md) で追加した OS メニューバーを唯一のアクセス導線とし、既存の右上メニューや共通設定 UI には項目を追加しない。
  - Task 02 で新設する `View` メニュー配下、ズーム項目の下にセパレーターを挟んで `Font settings...` を配置する。
  - メニュー項目はフォント設定モーダルを開く単発アクションに留め、メニュー内でのフォント一覧表示や JS 状態との双方向同期は行わない。
  - OS メニュー経由の起動時は Task 01 と同じ安全ガード（起動読み込み中・起動タイムアウト中・他モーダル／確認ダイアログ表示中の抑止）を適用する。
- **変更対象範囲・フォント指定方式**
  - 変更対象は **UI 全体**・**カード本文**（`.markdown-body` およびカードエディタ本文入力欄等）・**等幅フォント**（コードブロック・`font-mono`）の 3 区分とし、それぞれ個別に指定可能にする。
  - `src/index.css` で 3 区分の CSS カスタムプロパティ（例: `--app-font-ui` / `--app-font-body` / `--app-font-mono`、既定値は従来のフォントスタック）を定義し、`font-mono` は Tailwind v4 の `@theme inline`（`--font-mono`）経由で参照させる。
  - Rust 側に pure Rust クレート（`fontdb` 等）を追加し、OS インストール済みフォントのファミリー名一覧を取得するコマンドを提供して、モーダル内で検索・選択できるようにする。
- **適用方式・フォールバック・FOUC 対策**
  - カスタムフォント設定時は `document.documentElement.style.setProperty(...)` で対象区分の既定フォントスタックの先頭に挿入する。未設定・リセット時は `removeProperty` で既定値へ戻す（CSP `style-src 'self'` 準拠）。
  - フォールバックとして従来の既定フォントスタックを常に末尾へ連結することで、指定フォントが存在しない・削除された環境でも表示崩れを防ぐ。
  - 初期描画時のちらつき（FOUC）対策は、`src/main.tsx` で `hydrateKvStore()` 完了直後（`mountApp()` 前）に保存済みフォント設定を `document.documentElement` へ適用することで完結させる。`index.html` の初期ローディング画面にはテキストが存在しないためこれで FOUC は発生せず、Web 版共用の `public/theme-init.js` へ Tauri 専用処理を持ち込まない。
- **Web 版との境界**
  - Tauri 実行時（`import.meta.env.VITE_TAURI === 'true'`）限定の機能とし、フォント設定モーダルは `lazy()` による遅延ロードで `VITE_TAURI === 'true'` ガード内でのみマウントする。Web 版の初期バンドル・UI・既存表示設定に影響させない。
  - 状態管理と副作用は `src/App.tsx` に直接書かず、専用モジュール／フックまたはストアへ分離する。
- **永続化**
  - 設定値は端末ローカル（`v1.9.3` で分離・整形済みの新 `settings.json` / `state.json` 構成、`src/storage/kvStore.ts` 経由）に保存し、BYOS 同期対象には含めない（端末ごとにインストール済みフォントが異なるため）。
- **モーダル UI の基本方針**
  - OS ダイアログではなく Fragmenta 内のモーダルとして実装する（`DialogShell` / `ModalHeader` / `ModalOverlay`・`useModalEscape` を用い、`docs/ui_semantics_conventions.md` に準拠する）。
  - UI・カード本文・等幅の 3 区分それぞれに、現在のフォント名を表示する選択トリガーボタンとプレビュー文字列を配置し、`Close` ボタンで閉じる。
  - **フォント選択ピッカー（VS Code テーマ選択方式）**: トリガーボタンを押すと、モーダル内に検索入力欄とスクロール可能な候補リストを持つピッカー（オーバーレイ / サブビュー）を開く。位置計算を伴うドロップダウンは使わず、入力による大文字・小文字を区別しない部分一致絞り込みと上下キー＋`Enter` / クリック確定、`Esc` でピッカーだけ閉じる構成とする。リスト先頭には常に `System default` を置く。
  - **即時反映方式**: フォントを選択した時点でプレビュー・アプリ全体へ即時反映し、端末ローカルへ保存する。独立した `Reset to Default` ボタンや `Save` / `Cancel` ボタンは置かない（既定値へ戻す操作は各選択ピッカー内の `System default` で行う）。
  - 通常 UI ラベル（見出し・ボタン・フォームラベル・`aria-label`）は英語（Sentence case）で統一し、説明文・注意文を置く場合は日英切り替えに対応する。
- **テスト**
  - フォント設定の正規化・`font-family` 文字列生成（クォート・エスケープ・フォールバック連結）・永続化読み書きの単体テストを追加する。
  - Rust 側のフォント列挙コマンドおよび `menu.rs` のアクション ID に単体テストを追加する。

## 完了条件

- Tauri デスクトップ版の OS メニューバーからフォント設定モーダルを開き、表示フォントの変更・リセットと端末ローカルへの永続化ができること。
- BYOS 同期データおよび Web 版のバンドル・UI に影響がないこと。
- `npm run format:check`、`npm test`、`npm run build`、および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/App.tsx` および `src/hooks/` / `src/stores/` の結合面を変更するため、`npm run build` 後に影響範囲の `--project=blink` E2E がパスすること。
