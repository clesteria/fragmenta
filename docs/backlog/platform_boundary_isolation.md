# Web / Tauri プラットフォーム境界の集約

- **想定区分（目安）**: PATCH

## 概要

各ファイルに散在している `import.meta.env.VITE_TAURI === 'true'` 分岐と、`src/App.tsx` 内に同居している Tauri 固有のイベント購読・競合ダイアログ配線を、プラットフォーム境界モジュール・専用フックへ集約する。

> [!NOTE]
> `src/App.tsx` のオーケストレーション責務（`masonryListKey` 生成やレイアウト／モーダル結線）の過分割は [app_tsx_responsibility_split.md](./rejected/app_tsx_responsibility_split.md) で棄却済み。本項目はその棄却範囲には踏み込まず、Tauri 固有の配線・プラットフォーム分岐の分離のみを対象とする。

## 現状と課題

- `src/App.tsx`（1,649 行）にレイアウト配線だけでなく、Tauri 固有の `settings.json` 破損通知・外部変更再読込イベント購読・`SettingsConflictDialog` 表示制御が同居している。
- `import.meta.env.VITE_TAURI === 'true'` の分岐が UI・ストア・ストレージの各所に散らばっており、変更のたびに Web / Tauri 双方のバンドル混入や配線漏れ（`changedPrefsWorkspaceIds` 等）を人力で確認する必要が生じている。

## 対応方針

- 新機能タスクに入る前に、単独タスク（機能追加なし）として実施する。
- `src/App.tsx` のオーケストレーション結線自体は解体せず、Tauri 固有のイベント購読・競合ダイアログ制御のみを独立したモジュール／フックへ切り出す。
- プラットフォーム固有処理の差し替え口を境界モジュールへ寄せ、呼び出し側から散在する `VITE_TAURI` 条件分岐を減らす。
- 変更後は `npm run verify`・`npm run check:tauri-bundle` および影響範囲の `--project=blink` E2E で Web / Tauri 双方の分離・動作を検証する。
