# Task 02: 設定モーダル「アプリ情報」タブ新設・ビルド情報移動・ライセンス表示 UI

## 目的

`SettingsModal` の最後尾に「アプリ情報」タブを追加し、ビルド情報の移動、`fragmenta` 自身のライセンス・権利者表記・配布元、およびサードパーティライセンス一覧のスクロール表示を実装する。

## 要件・仕様

- **タブ構成（`src/components/modal/SettingsModal.tsx`）**
  - タブを「一般・データ」「保存先・外部連携」「アプリ情報」の 3 タブ構成にする。
  - 「アプリ情報」タブは閲覧専用のため、確定チェックボタンは非表示とする。
- **移動・表示項目**
  - 「一般・データ」タブにある「ビルド情報」（`__APP_COMMIT_HASH__` および `__APP_REPO_URL__` ベースのコミットリンク）を「アプリ情報」タブへ移動する（アプリ独自のバージョン番号表記は導入しない）。
  - **アプリ情報・権利者・ライセンス・配布元**:
    - アプリ名（`fragmenta` 固定。`VITE_APP_TITLE` はブラウザタブのサイト名用途のためここには反映しない）
    - 権利者表記：`Copyright (c) 2026 clesteria`
    - ライセンス：`GNU Affero General Public License v3.0 (AGPL-3.0)`
    - 配布元リポジトリ URL：`__APP_REPO_URL__ || 'https://github.com/clesteria/fragmenta'`（専用の `.env` 変数は新設しない）
- **サードパーティライセンス表示**
  - 「アプリ情報」タブ表示時に `./THIRD-PARTY-LICENSES.txt` を `fetch` で遅延取得し、スクロール可能な `<pre>` 領域（`max-h-60 overflow-y-auto` 等）に表示する。取得中・取得失敗時のフォールバック表示を備える。
- **ドキュメント更新**
  - `docs/design_spec.md` の `SettingsModal.tsx` 仕様へ 3 タブ構成（「一般・データ」「保存先・外部連携」「アプリ情報」）を反映する。

## 完了条件

- 設定モーダルに「アプリ情報」タブが表示され、ビルド情報・`fragmenta` ライセンス・サードパーティライセンスが確認できること。
- `npm test -- --run && npm run build` がパスすること。
