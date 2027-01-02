# Task 02: `StatusToast` の表示位置統一と手動閉じ（`autoDismiss: false`）対応

## 目的

後続の常駐通知統一およびモーダル内エラーバナー移行の土台として、`StatusToast` の表示位置をトップバー・サイドバーを無視した画面上部中央固定として明文化・統一し、ユーザーが閉じるボタン（×）を押すまで自動消去しない `autoDismiss: false` オプションをトースト基盤に追加する。

## 不変条件

- `autoDismiss` を省略した既存呼び出し（`success` / `warning` / `error`）の自動消去タイミング（`TOAST_DURATION_MS`）と同時表示上限（`MAX_VISIBLE_TOASTS = 3`）を維持する。
- `autoDismiss: false` のトーストは、× ボタン押下（`dismissToastById`）または上限超過による押し出し以外では消えない。
- モーダルの開閉状態やトップバー・サイドバーの有無によってトースト位置を動的に切り替えない。
- トーストの ARIA 属性（`error` は `role="alert"`、それ以外は `role="status"`）と閉じるボタンの `aria-label="Close notification"` を維持する。

## 非対象・決定済みトレードオフ

- モーダル専用トーストコンポーネントは新設せず、単一の `StatusToast` で扱う。
- 画面上部の要素（トップバー・カード・モーダル等）への重なりは許容し、表示位置は常に画面上部中央固定とする（下部固定 UI やモーダル配置との競合回避のための動的オフセットは設けない）。
- 各モーダル内 `StatusBanner` の置き換えは Task 05 / Task 06 で行い、本タスクでは基盤と単体テストのみに留める。
- `ImportConfirmModal` / 修復警告 / エクスポート失敗の常駐通知移行は Task 03 で行う。

## 要件・仕様

- **1. 型・オプション追加・導出ヘルパー（`src/hooks/notificationUtils.ts` / `src/stores/notificationsStore.ts`）**
  - `ToastItem` に `autoDismiss?: boolean`（既定 `true` 相当）を追加する。
  - 後続タスク（Task 05 / Task 06）の配線で再利用できるよう、`export interface ShowToastOptions { autoDismiss?: boolean }` を公開する。
  - `showToast` の呼び出しインターフェースを `showToast(message, variant, options?: ShowToastOptions)` へ拡張する。
  - `autoDismiss === false` の場合は `setTimeout` による自動消去タイマーを登録しない。
  - `dismissToastById` で閉じた際および上限超過で押し出された際は、従来通り `clearToastTimer` を確実に実行する。
  - `notificationUtils.ts` に表示仕様を導出する純粋関数（閉じるボタン表示・手動閉じ可否の判定、および `role` 導出）を追加し、`StatusToast.tsx` から参照する（`environment: 'node'` の単体テストでマトリクス全行を検証するため）。

- **2. 閉じるボタン・`pointer-events`・自動消去の挙動マトリクス（`StatusToast.tsx` / `notificationsStore.ts`）**

| `variant` | `autoDismiss` | 自動消去タイマー | 閉じるボタン（×）    | `pointer-events`                        | `role`   |
| --------- | ------------- | ---------------- | -------------------- | --------------------------------------- | -------- |
| `success` | 省略 / `true` | 2200ms で消去    | 非表示               | 透過（親の `pointer-events-none` 継承） | `status` |
| `success` | `false`       | 登録しない       | 表示（手動閉じ可能） | `pointer-events-auto`                   | `status` |
| `warning` | 省略 / `true` | 5500ms で消去    | 表示                 | `pointer-events-auto`                   | `status` |
| `warning` | `false`       | 登録しない       | 表示                 | `pointer-events-auto`                   | `status` |
| `error`   | 省略 / `true` | 5500ms で消去    | 表示                 | `pointer-events-auto`                   | `alert`  |
| `error`   | `false`       | 登録しない       | 表示                 | `pointer-events-auto`                   | `alert`  |

- **3. 表示位置・文字サイズ・最大幅の統一（`src/components/layout/StatusToast.tsx`）**
  - デスクトップ幅・モバイル幅とも、トップバー・サイドバーを無視した画面上部中央固定（`fixed top-4 left-1/2 z-[70] -translate-x-1/2 flex-col items-center`）とする（現行の `StatusToast.tsx` と同位置を維持）。
  - コンテナの最大幅はモバイル `max-w-md`（`w-[calc(100vw-2rem)]`）、PC（`md:` 以上）は `md:text-sm` 化と後続タスクのエラー文言移行に合わせて 1 文が折り返しにくい `md:max-w-xl`（576px）へ広げる（短いメッセージは引き続きコンテンツ幅で表示）。
  - フォントサイズは既存のトースト系 UI（`UndoToast.tsx` / `PendingSyncToast.tsx` / `TagManageBar.tsx`）に合わせ、モバイルは `text-xs`、PC（`md:` 以上）は一段階上げた `md:text-sm` とする。
  - アニメーションは既存の `.animate-toast-enter`（`toast-enter-down`）/ `.animate-toast-exit`（`toast-exit-up`）をそのまま維持する。
  - `z-[70]` 以上の重なり順と親コンテナの `pointer-events-none` を維持し、手動閉じ可能なトースト本体（上記マトリクスの `pointer-events-auto` 対象）のみクリック可能にする。自動消去の `success` トーストは背面のモーダル・ボタン操作を妨げない。

- **4. 単体テスト**
  - `src/hooks/notificationUtils.test.ts` で以下をアサートする。
    - 上記マトリクス全 6 行について、閉じるボタン表示・手動閉じ可否の判定と `role` 導出結果が一致すること。
  - `src/stores/notificationsStore.test.ts` で以下をアサートする（Vitest は `environment: 'node'` のため、テスト側で `window` をスタブし `vi.useFakeTimers()` を併用して偽陽性を防ぐ）。
    - `autoDismiss: false` 指定時に `setTimeout` が呼ばれない（タイマーが登録されない）こと、および `TOAST_DURATION_MS[variant]` 経過後もトーストが消えないこと。
    - `dismissToastById` 呼び出しで即座に消えること。
    - 既定（`autoDismiss` 省略）のトーストは従来通りタイマー経過で消えること。
    - 上限（3 件）超過時（`autoDismiss: false` と自動消去トーストの混在ケースを含む）に古いトーストから押し出され、自動消去トーストのタイマーがクリーンアップされること。

## 完了条件

- 上記「要件・仕様」およびマトリクスの全項目が、対応する単体テスト（`notificationUtils.test.ts` / `notificationsStore.test.ts`）で確認済みであること。
- 完了報告時に、要件・マトリクス行と実装箇所・検証手段（タイマー非登録・経過後の残存アサート、導出結果アサート等）の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- ストア層の挙動および `StatusToast` 配置を変更するため、`npm run build` 後に対象範囲の `npx playwright test --project=blink` がパスすること。
