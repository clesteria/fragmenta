# システムフォント一覧の取得失敗時 UI を 2 択ダイアログ／通知へ整理

- **想定区分（目安）**: PATCH

## 概要

Tauri デスクトップ版の `FontSettingsModal` において、OS フォント一覧の取得に失敗した際に空のリスト・検索窓付きのモーダルを見せるのをやめ、カスタムフォント設定の有無に応じて「2 択の確認ダイアログ」または「エラー通知のみ」へ切り替える。

> [!NOTE]
> エラー通知の扱い（トースト＋`Notifications` ベル併用）は [persistent_error_and_warning_notifications.md](./persistent_error_and_warning_notifications.md) の方針と揃える。

## 現状と課題

- `src/components/modal/FontSettingsModal.tsx` はモーダルを先に開いたうえで `listSystemFontFamilies()` を IPC 呼び出ししている。
- 取得に失敗した場合でもモーダルが開いたままになり、`src/components/modal/FontPicker.tsx` の検索欄直下に `<p role="alert">` でエラーメッセージが表示される。
- 取得失敗時にユーザーが実際に行えるのは実質「何もしない」か「`System default` に戻す」の 2 つだけであり、一覧が空に近い設定モーダルを開いたままにするのは UI として不自然で、レイアウトズレも生む。

## 対応方針

- **カスタムフォント設定が 1 スロットでもある場合**:
  - `FontSettingsModal` は表示せず、「そのままにする（Cancel）」「すべて `System default` に戻す」の **2 択ダイアログ**（`ConfirmDialog` 等）を表示する。
  - 復旧動作として `ui` / `body` / `mono` を個別に残す必然性はないため、一括リセットの 2 択とする。
- **全スロットがすでに `System default` の場合**:
  - 戻す対象がないため `FontSettingsModal` も 2 択ダイアログも表示せず、取得失敗のエラー通知（トースト＋ベル通知）のみを出す。
- **取得タイミング（タスク化時に確定）**:
  - メニュー操作後にフォント一覧を取得し、成功時のみ `FontSettingsModal` を開く流れを基本候補とする（取得中の連打防止・ローディング表現の有無、または先に開いて失敗時に閉じる案との比較はタスク化時に決める）。
- **既存エラー表示の整理**:
  - 上記移行後、`FontPicker.tsx` 内の取得エラー表示（`loadError` / `<p role="alert">`）が不要になるため削除を検討する。
