# Task 02: 設定モーダル About タブ新設・ビルド情報移動・ライセンス表示 UI

## 目的
`SettingsModal` の最後尾に「About」タブ（表示名は確定後に反映）を追加し、ビルド情報の移動、`fragmenta` 自身のライセンス・権利者表記・配布元、およびサードパーティライセンス一覧のスクロール表示を実装する。

## 要件・仕様
- **タブ構成（`src/components/modal/SettingsModal.tsx`）**
  - タブを「一般・データ」「保存先・外部連携」「About（仮）」の 3 タブ構成にする。
  - About タブは閲覧専用のため、確定チェックボタンは非表示とする。
- **移動・表示項目**
  - 「一般・データ」タブにある「ビルド情報」セクションを About タブへ移動する。
  - アプリ名（`VITE_APP_TITLE` / `fragmenta`）、著作権表示（`Copyright ...`）、`fragmenta` のライセンス（`GNU Affero General Public License v3.0 (AGPL-3.0)`）、配布リポジトリ URL（決定後に設定）を表示する。
- **サードパーティライセンス表示**
  - About タブ表示時に `./THIRD-PARTY-LICENSES.txt` を `fetch` で遅延取得し、スクロール可能な `<pre>` 領域（`max-h-60 overflow-y-auto` 等）に表示する。取得中・取得失敗時のフォールバック表示を備える。
- **ドキュメント更新**
  - `docs/design_spec.md` の `SettingsModal.tsx` 仕様へ 3 タブ構成を反映する。

## 完了条件
- 設定モーダルに About タブが表示され、ビルド情報・`fragmenta` ライセンス・サードパーティライセンスが確認できること。
- `npm test -- --run && npm run build` がパスすること。
