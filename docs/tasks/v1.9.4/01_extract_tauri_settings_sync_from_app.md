# Task 01: App.tsx からの Tauri 設定同期・競合ダイアログ配線の分離

## 目的

`src/App.tsx` に同居している Tauri 固有の `settings.json` 破損通知・外部変更再読込イベント購読・`SettingsConflictDialog` 表示制御を、専用フック（`src/hooks/useTauriSettingsSync.ts`）および専用ブリッジコンポーネント（`src/components/modal/TauriSettingsBridge.tsx`）へ分離する。`src/App.tsx` 本来のオーケストレーション責務を解体せず、Tauri 固有の副作用境界と単体テスト可能性を独立させる。

## 不変条件

- `src/App.tsx` のオーケストレーション責務（`masonryListKey` 生成、レイアウト・モーダル結線、ワークスペース切替時の複数ストア横断リセット）には手を加えない（[app_tsx_responsibility_split.md](../../backlog/rejected/app_tsx_responsibility_split.md) の棄却範囲を遵守）。
- Web ビルド（`dist/assets/*.js`）に `SettingsConflictDialog`・`settings-json-corrupted`・`kv_load_all`・`kv_read_settings` 等の Tauri 専用コード・文字列を一切混入させない（`npm run check:web-bundle` がパスする）。
- Tauri 実行時の `settings.json` 破損通知・外部変更反映（`theme` / `locale` / `workspacesChanged` / `changedPrefsWorkspaceIds`）・フォーカス／可視化復帰時の再読込・`SettingsConflictDialog` の競合解決に挙動変更や回帰を起こさない。
- フックの cleanup 時に `onSettingsCorruption` / `onExternalSettingsApplied` の購読解除、`window` / `document` リスナー解除、および `setSettingsConflictResolver(null)` を必ず実行し、リソースリークを残さない。

## 非対象・決定済みトレードオフ

- 新機能追加（OS メニューバー・ズーム・カスタムフォント等）は本タスクに含めない（`v1.9.5` で扱う）。
- `src/App.tsx` の他フックへの追加分割や Context 化は行わない（棄却済み方針を踏襲）。
- `TauriSettingsBridge` は `lazy()` にせず、`src/App.tsx` 内の `if (import.meta.env.VITE_TAURI === 'true')` ブロックで直接マウントする。起動直後から `onSettingsCorruption` / `onExternalSettingsApplied` / `setSettingsConflictResolver` を同期的に登録する必要があるためであり、Web ビルドでは Rollup / Rolldown の dead-code elimination により `TauriSettingsBridge`・`useTauriSettingsSync`・`SettingsConflictDialog` ごと完全に除去される。

## 要件・仕様

- **1. 専用フック `src/hooks/useTauriSettingsSync.ts`（新設）**
  - `src/App.tsx`（L851〜934 付近）から、Tauri 設定同期・競合解決の状態および副作用をすべて切り出す。
  - 引数（`UseTauriSettingsSyncOptions`）として、以下をアクセサ／コールバック経由で受け取る:
    - `locale: Accessor<Locale>`
    - `activeWorkspaceId: Accessor<string>`
    - `pushPersistentNotification`: 永続エラー通知の登録コールバック
    - `clearNotificationByKey`: キー指定での通知クリアコールバック
    - `syncThemeFromStorage`: テーマ再同期コールバック
    - `syncLocaleFromStorage`: ロケール再同期コールバック
    - `reloadWorkspaces`: ワークスペース一覧再読込コールバック
    - `reloadViewPrefsFromStorage`: アクティブワークスペースの表示設定再読込コールバック
  - 内部状態と公開 API:
    - `pendingSettingsConflict`: 現在の競合ダイアログ待機状態（`Accessor<{ conflict: SettingsWorkspaceConflict; resolve: (choice: SettingsConflictChoice) => void } | null>`）
    - `handleChooseSettingsConflict(choice: SettingsConflictChoice)`: 現在の待機中競合を解決して状態を `null` に戻す。待機中競合がない場合は no-op。
  - `onSettled` による購読・イベント登録と cleanup:
    - `onSettingsCorruption` / `onExternalSettingsApplied` の購読、`window` の `focus` リスナー、`document` の `visibilitychange` リスナー、`setSettingsConflictResolver` の登録を行い、戻り値 cleanup 関数ですべて確実に解除する。
    - 必要に応じてテスト容易性のために購読・再読込関数群の注入オプション（デフォルトは `src/storage/kvStore.ts` の実装）を設け、`createRoot` 単体テストで全分岐を直接検証できるようにする。
  - `useTauriSettingsSync` は Tauri 専用フックのため、`src/hooks/index.ts` には再エクスポートせず `TauriSettingsBridge.tsx` から直接 import する（Web ビルドのバレル経路とプラットフォーム境界を明確化する）。

- **2. 専用ブリッジコンポーネント `src/components/modal/TauriSettingsBridge.tsx`（新設）**
  - `src/hooks/useTauriSettingsSync` を直接 import して呼び出し、`<Show when={pendingSettingsConflict()}>` で `<SettingsConflictDialog>` を描画する Tauri 専用コンポーネントを作成する。
  - `props` は既存の `AppModals.tsx` / `SettingsConflictDialog.tsx` に揃えて値 props（`locale: Locale`・`activeWorkspaceId: string`）とコールバックで受け取り、`useTauriSettingsSync` へは `() => props.locale`・`() => props.activeWorkspaceId` で渡す。
  - SolidJS 2.0 規約に従い、`props` を関数先頭で分割代入せず `props.*` で参照する。

- **3. `src/App.tsx` の配線整理**
  - `src/App.tsx` から `SettingsConflictDialog`、`onExternalSettingsApplied`、`onSettingsCorruption`、`reloadSettingsFromDisk`、`setSettingsConflictResolver`、`SettingsConflictChoice`、`SettingsWorkspaceConflict` の直接 import と、L851〜934 の Tauri 固有イベント購読・競合ダイアログ実装を除去する。
  - SolidJS コンパイラの制約（JSX 三項演算子や `<Show>` では Web ビルドの dead-code elimination が阻害される）に従い、`if (import.meta.env.VITE_TAURI === 'true')` ブロック内で `settingsConflictElement = <TauriSettingsBridge ... />` を組み立てる 1 箇所の配線に留める。

- **イベント・状態遷移マトリクス**

| 入力・イベント                                                | 条件                                                                 | 期待挙動                                                                                                                                  |
| ------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `onSettingsCorruption(true)`                                  | Tauri 実行時                                                         | `key: 'settings-json-corrupted'`, `variant: 'error'` の永続通知を `locale()` に応じた日英文言で登録する                                   |
| `onSettingsCorruption(false)`                                 | Tauri 実行時                                                         | `clearNotificationByKey('settings-json-corrupted')` を呼ぶ                                                                                |
| `onExternalSettingsApplied(event)`                            | `'theme' in event`                                                   | `syncThemeFromStorage()` を呼ぶ                                                                                                           |
| `onExternalSettingsApplied(event)`                            | `'locale' in event`                                                  | `syncLocaleFromStorage()` を呼ぶ                                                                                                          |
| `onExternalSettingsApplied(event)`                            | `event.workspacesChanged === true`                                   | `reloadWorkspaces()` を呼ぶ                                                                                                               |
| `onExternalSettingsApplied(event)`                            | `event.changedPrefsWorkspaceIds` に `activeWorkspaceId()` を含む     | `reloadViewPrefsFromStorage()` を呼ぶ                                                                                                     |
| `onExternalSettingsApplied(event)`                            | `event.changedPrefsWorkspaceIds` に `activeWorkspaceId()` を含まない | `reloadViewPrefsFromStorage()` を呼ばない                                                                                                 |
| `window` の `focus` イベント                                  | Tauri 実行時                                                         | `reloadSettingsFromDisk()` を呼ぶ                                                                                                         |
| `document` の `visibilitychange` イベント                     | `document.visibilityState === 'visible'`                             | `reloadSettingsFromDisk()` を呼ぶ                                                                                                         |
| `document` の `visibilitychange` イベント                     | `document.visibilityState !== 'visible'`                             | `reloadSettingsFromDisk()` を呼ばない                                                                                                     |
| 競合リゾルバ呼び出し → `handleChooseSettingsConflict(choice)` | 待機中競合あり                                                       | `pendingSettingsConflict()` が設定され、選択後に `null` へ戻り、Promise が `choice`（`'use-file' \| 'keep-app' \| 'cancel'`）で解決される |
| `handleChooseSettingsConflict(choice)`                        | 待機中競合なし                                                       | no-op（状態変更・例外なし）                                                                                                               |
| `onSettled` cleanup 実行                                      | アンマウント／スコープ破棄時                                         | 全購読解除・`focus` / `visibilitychange` リスナー解除・`setSettingsConflictResolver(null)` が実行される                                   |
| Web ビルド（`VITE_TAURI !== 'true'`）                         | ビルド時定数置換後                                                   | `TauriSettingsBridge`・`useTauriSettingsSync`・`SettingsConflictDialog` が Web バンドルへ含まれない                                       |

- **4. 単体テスト**
  - `src/hooks/useTauriSettingsSync.test.ts`（新設）で `createRoot` + `flush()` + `dispose()` を用い、上記マトリクスの全イベント・条件・cleanup を単体テストで検証する。

## 完了条件

- `src/App.tsx` から Tauri 設定同期・競合ダイアログの直接実装と関連 import が除去され、`useTauriSettingsSync` / `TauriSettingsBridge` へ分離されていること。
- 完了報告時に、要件・マトリクス行と実装箇所・テストケースの対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- `npm run check:tauri-bundle` がパスすること。
- `src/App.tsx`・`src/hooks/` の結合面を変更するため、`npm run build` 後に `npx playwright test e2e/tauri-smoke.spec.ts --project=blink` がパスすること。
