# Task 05: `useModalEscape` の IME 変換中 `Escape` ガード追加

## 目的

[06_tauri_custom_display_font_modal.md](./06_tauri_custom_display_font_modal.md) のフォントピッカーをはじめ、モーダル内のテキスト入力欄で IME 変換中に `Escape` を押した際、最前面モーダルが意図せず閉じてしまう不具合を共通フック層で解消する。

## 不変条件

- IME 変換中（`e.isComposing === true` または `e.keyCode === 229`）の `Escape` では `onEscape` を呼ばず、`preventDefault` / `stopPropagation` / `stopImmediatePropagation` も呼ばない（IME 自体の変換キャンセルを妨げない）。
- 非 IME 変換時の既存 `useModalEscape` 挙動（最前面モーダルのみ閉じる・伝播抑止・空スタック時は何もしない）を壊さない。
- `src/hooks/useModalEscape.ts` の変更を最小限に留め、呼び出し側コンポーネントへ局所的な `stopPropagation()` 回避策を持ち込まない。

## 非対象・決定済みトレードオフ

- `useModalEscape` 以外のショートカット／キーボードハンドラ（`useGlobalShortcuts`・`useDismissableLayer` 等）の IME 判定統一は今回対象外とする。
- `FontPicker` 等の各入力欄側での個別 `stopPropagation()` による局所回避策は、本タスク完了後に不要・重複となるため採用しない。
- フォント設定モーダル・検索ピッカー UI 自体は [06_tauri_custom_display_font_modal.md](./06_tauri_custom_display_font_modal.md) で扱う。

## 要件・仕様

- **1. IME 変換中ガードの追加（`src/hooks/useModalEscape.ts`）**
  - `handleModalEscapeKeyDown` の引数型に `isComposing?: boolean` および `keyCode?: number`（省略可能）を追加する（既存呼び出し・テスト互換のため optional）。
  - `e.key !== 'Escape'` のチェックと合わせて、`e.isComposing === true || e.keyCode === 229` の場合は `stack.triggerTopEscape()` を呼ばず `false` を返す。
  - これにより、`useModalEscape` を利用する全モーダル（既存モーダルおよび Task 06 のフォント設定モーダル／ピッカー）で、入力欄での IME 変換中 `Escape` がモーダル・ピッカー閉鎖を誤発火させない。

- **入力・状態マトリクス**

| `e.key`    | `e.isComposing`  | `e.keyCode`         | スタック状態 | 期待挙動                                                            |
| ---------- | ---------------- | ------------------- | ------------ | ------------------------------------------------------------------- |
| `Escape`   | `true`           | 任意                | 登録あり     | `false` を返し、`onEscape`・`preventDefault`・伝播抑止を呼ばない    |
| `Escape`   | `false` / 未指定 | `229`               | 登録あり     | `false` を返し、`onEscape`・`preventDefault`・伝播抑止を呼ばない    |
| `Escape`   | `false` / 未指定 | `229` 以外 / 未指定 | 登録あり     | 最前面 `onEscape` を実行し、`preventDefault`・伝播抑止を行い `true` |
| `Escape`   | `false` / 未指定 | 任意                | 空           | `false` を返し、既定動作を抑止しない                                |
| `Enter` 等 | 任意             | 任意                | 登録あり     | `false` を返し、`onEscape`・既定動作を抑止しない                    |

- **2. 単体テスト（`src/hooks/useModalEscape.test.ts`）**
  - `isComposing: true` 時の `Escape` で `onEscape` が呼ばれず、`preventDefault` / `stopPropagation` / `stopImmediatePropagation` も呼ばれないことを確認する。
  - `keyCode: 229`（`isComposing: false`）時の `Escape` で同様に無視されることを確認する。
  - 通常時（`isComposing` / `keyCode` 未指定の既存テスト、および `isComposing: false`・`keyCode: 27`）で最前面 `onEscape` が実行され伝播抑止されることを確認する。

## 完了条件

- `handleModalEscapeKeyDown` が IME 変換中（`isComposing: true` / `keyCode === 229`）の `Escape` を無視し、既存モーダルの入力欄を含めて誤閉鎖を起こさないこと。
- 完了報告時に、要件・マトリクス行と実装箇所・テストケースの対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `src/hooks/` のランタイム分岐を変更するため、`npm run build` 後に `npx playwright test --project=blink`（または影響範囲の対象 spec）がパスすること。
