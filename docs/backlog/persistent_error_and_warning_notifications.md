# エラー・警告表示の常駐通知（＋トースト連動）への統一

- **想定区分（目安）**: PATCH

## 概要

「時間経過（数秒）で消えると困るエラー・警告」を、`Notifications` ベルへの常駐通知＋トースト連動（`pushPersistentNotification`）へ寄せる。`Close` ボタンしかない独立エラーモーダルと、見落としやすいトーストのみの警告・I/O 失敗を整理し、表示ルートの基準を揃える。

## 現状と課題

- **インポート失敗（独立モーダル）**: `src/components/modal/ImportConfirmModal.tsx` が `Close` ボタンしかないエラー専用モーダルで画面操作をブロックしている。また、`ImportConfirmModal` が「3 択」「2 択確認」「エラー表示」の 3 役を兼ねている（配線元: `src/stores/dataTransferStore.ts` の `importError` / `reportImportError`、`src/hooks/useWorkspaceOverlayFlows.ts`、`src/components/modal/AppModals.tsx`、`src/App.tsx`）。
- **データ修復警告（トーストのみ）**: `src/stores/notesStore.ts` の `flushRepairWarnings`（`consumeRepairWarnings`）が `src/App.tsx` で `onWarning: (msg) => showToast(msg, 'warning')` に配線されており、5.5 秒で自動消去されて `Notifications` ベルに残らない。起動時や Workspace 切替時に発生すると見落としやすい。
- **エクスポート失敗（トーストのみ）**: `src/hooks/useTauriMenuActions.ts` の `export` / `export-all-workspaces` 失敗時は `options.showToast(..., 'error')` のみで `Notifications` ベルに残らない。インポート失敗とデータ転送（I/O）の失敗として扱いが揃っていない。

## 対応方針

- **通知表示ルートの判断基準**:
  - その場で判断・選択を強制する必要があるもの（競合確認・起動タイムアウト復旧・破壊的操作確認）→ モーダル。
  - 時間経過で消えると困るもの（継続中の異常、自動修復の事実、原因詳細を読み直したい失敗）→ `pushPersistentNotification`（常駐通知＋トースト連動、`dismissible: true`）。
  - 単発操作の即時フィードバックで消えても問題ないもの（コピー失敗、共有リンク先不在など）→ トーストのみ。
  - フォーム・モーダル内の操作に閉じたエラー → インラインバナー（`StatusBanner` / `ConflictBanner`）。
- **インポート失敗の移行**:
  - `src/stores/dataTransferStore.ts` の `importError` シグナルおよび `ImportConfirmModal.tsx` のエラーモーダル分岐を削除し、`pushPersistentNotification`（`variant: 'error'`、`dismissible: true`）へ通知する。
  - `src/App.tsx`・`src/components/modal/AppModals.tsx`・`src/hooks/useWorkspaceOverlayFlows.ts` から `importError` / `onClearImportError` の配線を整理する。
- **データ修復警告の移行**:
  - `src/App.tsx` の `createNotesStore` の `onWarning` を、`pushPersistentNotification`（`variant: 'warning'`、`dismissible: true`）へ変更する。
  - 複数件の警告が同時に返る場合に上書きされないよう、通知キー（例: メッセージ内容や連番・集約表示）の扱いを決める。
- **エクスポート失敗の移行**:
  - `src/hooks/useTauriMenuActions.ts` の `export` / `export-all-workspaces` 失敗時の通知を `pushPersistentNotification`（`variant: 'error'`、`dismissible: true`）へ切り替える。
- **単体テストの更新**:
  - 変更対象ストア・フック（`dataTransferStore.test.ts`、`useTauriMenuActions.test.ts`、`notesStore.test.ts` 等）で、`pushPersistentNotification` 呼び出しと既存仕様の整合を確認する。
