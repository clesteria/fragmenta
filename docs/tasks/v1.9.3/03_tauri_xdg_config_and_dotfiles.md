# Task 03: Tauri 版の XDG パス準拠・設定ファイル分離と整形

## 目的

Tauri デスクトップ版の保存先を Linux / macOS で XDG ベースディレクトリ準拠（ディレクトリ名 `fragmenta` 固定）へ統一し、dotfiles 管理対象の設定ファイル（`~/.config/fragmenta/settings.json`）とランタイム状態・データ（`~/.local/share/fragmenta/`）を分離する。

## 要件・仕様

- **前提**
  - [02_setting_scope_workspace_vs_global.md](./02_setting_scope_workspace_vs_global.md) で確定した設定スコープ・キー構成をそのまま新スキーマへ反映する。
  - `src-tauri/tauri.conf.json` の `identifier`（`com.clesteria.fragmenta`）は macOS バンドル ID / Linux デスクトップ識別子として維持し、保存ディレクトリ名（`fragmenta`）とは切り離す。
- **保存先パス（OS 別）**
  - **Linux / macOS（XDG 準拠）**:
    - 設定ファイル（dotfiles 対象）: `$XDG_CONFIG_HOME/fragmenta/settings.json`（未設定・空文字・相対パスの場合は XDG 仕様に従い `$HOME/.config/fragmenta/settings.json` へフォールバック）
    - データ・ランタイム状態（dotfiles 非対象）: `$XDG_DATA_HOME/fragmenta/`（未設定・空文字・相対パスの場合は `$HOME/.local/share/fragmenta/` へフォールバック）
  - **Windows（Roaming / Local 分離）**:
    - 設定ファイル（dotfiles 対象）: `%APPDATA%\fragmenta\settings.json`
    - データ・ランタイム状態（dotfiles 非対象）: `%LOCALAPPDATA%\fragmenta\`（`state.json`, `credentials.json`, `snapshots/`, `images/`）
- **ファイル分離と責務**
  - **レガシー互換の整理**:
    - マルチワークスペース化以前の単一設定キー `fragmenta_byos_config_v1`（`loadByosConfig` / `saveByosConfig` / `byosConfigSecret`、`src/byos/config.ts`・`src/byos/index.ts`・`src/byos/authClient.ts`・`src/storage/kvStore.ts`）を本タスクで削除し、新スキーマには含めない。
    - ワークスペースごとの非機密リモート接続情報は `workspaces` 配列内の `byosConfig`（`s3AccessKeyId`・`s3SecretAccessKey` を除く）として `settings.json` で管理する。
  - **config 側（`settings.json`、整形済み JSON、dotfiles 対象）**:
    - 2 スペースインデント＋末尾改行（`\n`）・安定したキー順序で書き出し、dotfiles の diff ノイズを抑える。
    - `workspaces` は二重エスケープ文字列ではなく、整形された構造化 JSON として含める。ベースは `toWorkspaceRemoteMeta`（[workspaceData.ts](../../../src/domain/workspaceData.ts)）に揃え、`updatedAt`・`syncFilePath`・`remoteMetaSynced` および未使用プロバイダ側のフィールドを除外する。
    - `s3AccessKeyId`・`s3SecretAccessKey` を含む機密・認証識別子は出力に含めず引き続き `credentials.json` 側へ分離する（`CredentialsEnvelope` の `workspaceSecrets` を拡張して両方保持）。
    - `mode: 'local'` のワークスペース（およびその `preferences`）は `settings.json` から除外し、`state.json`（`localWorkspaces[]`）側へ分離する。`local` ↔ `remote` のモード切替時は旧ファイル側のエントリを確実に削除し、読み込み時に再結合する。WS ごとの共有可否フラグ（`remote` の非公開化）は本タスクでは扱わない（保留）。
    - 将来の `v1.9.4` で追加する表示フォント等も受け入れられる拡張可能な構造にする。
    - 手編集時の保護方針（確定）: アプリ内保存時およびウィンドウフォーカス復帰時（`focus` / `visibilitychange` が `visible` に戻ったタイミング）にディスク上の `settings.json` を再読込し、ベースライン（起動時・前回保存成功時のスナップショット、既知スキーマへ正規化済み）と比較して 3-way キー単位マージ（後勝ち）を行う。未知フィールドは保持せず、既知スキーマ（`schemaVersion` / `theme` / `locale` / `workspaces` および各既知フィールド）のみを書き出す（外部編集から取り込むエントリも既知スキーマへ正規化する）。フォーカス復帰時の再読込では、`focus` と `visibilitychange` の連続発火やダイアログ表示中の再入を防ぐため実行中（in-flight）ガードを設け、マージ結果がディスク上の現行内容と同一でアプリ側にも未保存変更がない場合は `kv_save_settings` を呼ばずスキップする。トップレベル設定（`theme` / `locale`）はアプリ側でベースラインから変更があったキーのみメモリ値で上書きし、アプリ側未変更かつディスク側で変更があったキーはディスク値を採用してアプリ側ストア（`themeStore` / `localeStore` の書き込みを伴わない再同期メソッド）へも反映する。構文エラーがある破損ファイルは安全にフォールバックして自動上書きを停止し、`kvStore` 側に破損状態を保持したうえで `App` マウント後の通知登録時に永続通知（`pushPersistentNotification`）で `settings.json` の構文エラーと自動上書き停止中であることを知らせる。ウィンドウフォーカス復帰時の再読込で正常な JSON を読めた場合は破損状態を解除（`onSettingsCorruption` 経由で `clearNotificationByKey('settings-json-corrupted')`）し、最新設定の反映と自動保存を自動復帰させる。このとき、実行中に破損して直前のベースラインが残っている場合は通常の 3-way マージで復帰し、起動時から破損していてベースラインがない場合は初回読み込みのやり直し相当としてディスク上の `settings.json` をそのまま基準（ベースライン）に採用してアプリへ反映する（`state.json` 側のローカル WS や端末状態は維持し、書き戻しは正規化差分がある場合のみ）。
    - `workspaces` の外部変更検知・マージ（確定）: 保存時・ウィンドウフォーカス復帰時の再読込でディスク側の `workspaces` をメモリ上の値およびベースライン（起動時・前回保存成功時のスナップショット）と ID 単位で比較する。
      - **外部で新規追加された ID**（ベースラインになくディスクのみ存在）: そのまま `settings.json` に保持し、アクティブワークスペースを変えずに `workspacesStore` の一覧へ即時反映する（`reloadWorkspaces` 連携）。
      - **アプリで新規作成された ID**（ベースラインになくアプリのみ存在）: そのまま `settings.json` へ書き込む。
      - **アプリで削除・ローカル化・ID 変更された旧 ID**（ベースラインにありアプリから欠落・ディスクには残存）: ディスク側で同時に編集されていた場合も含め、アプリ側の明示操作を優先して `settings.json` から旧 ID を除去する。
      - **外部で削除された ID**（ベースラインにありディスクから欠落）: 案A（アプリ側優先で復元）とし、メモリ上の定義を `settings.json` へ書き戻す。
      - **同一 ID で設定が変化していた場合**: ワークスペース定義本体（`name` / `icon` / `accent` / `showNoteDate` / `noteDateFormat` / `focusNoteDateFormat` / `readOnlySortBy` / `byosConfig`）と `preferences`（`bundleChains` / `layoutMode`）を分けて比較する。
        - `preferences` はトップレベル表示設定（`theme` / `locale`）と同じく常にキー単位の後勝ちで自動マージし、警告ダイアログの対象にはしない（定義本体と同時に外部変更されていた場合も同様）。ディスク側でキーが削除された場合はメモリ側からも該当キーを削除してデフォルト値へ戻す。ディスク側で変化があったワークスペース ID は `onExternalSettingsApplied`（`changedPrefsWorkspaceIds`）で通知し、アクティブなワークスペースが該当する場合は `viewPreferencesStore` の書き込みを伴わない再読込メソッドで UI 状態（`bundleChains` / `layoutMode`）へ反映する。
        - 定義本体（`accent` を含む）が変化していた場合（アプリ側未変更・ディスク側のみ変更の場合も含む）は、1 件ずつ直列キューで警告ダイアログを表示し、`Keep app`（アプリ側優先） / `Use file`（ファイル側優先）を選ばせる（ダイアログのボタンラベルは UI 規約に従い英語固定 `Cancel` / `Use file` / `Keep app` とし、見出し・説明文は日英切り替え）。`Keep app` 時は他ワークスペース・他キーおよび後勝ちマージ済みの `preferences` を保持したまま該当ワークスペースの定義本体のみメモリ値で書き込む。`Use file` 時は `workspacesStore` にも即時反映する。キャンセル／閉じた場合は上書きを中止して残りの確認も中断し、途中までのマージ結果をメモリ・ストア・ディスクのいずれにも残さない（全件確認完了後に一括適用する）。アプリは強制終了しない。
      - `src/storage/` は純粋 TypeScript 層を維持するため、`kvStore.ts` 側にイベント／コールバック登録口を設け、UI 側（`App.tsx` 等）でダイアログ表示とストア反映を行う。
  - **data 側（dotfiles 非対象）**:
    - 既存の `settings.json` からランタイム状態・UI 内部状態を分離して機能に合ったファイル名（`state.json`）へ改名する。
    - `credentials.json`（Unix `0600` 維持）・`snapshots/`・`images/` は data 側へ配置する。
  - **Rust / フロントエンド間インターフェース**:
    - `src-tauri/src/storage.rs` の `kv_load_all` 戻り値へ `state` を追加し、`kv_save_state` および保存時再読込用の `kv_read_settings` コマンドを新設して `src-tauri/src/lib.rs` の `generate_handler!` へ登録する。`kv_load_all` / `kv_read_settings` のファイル読み込みでは `ErrorKind::NotFound` のみ `"{}"` へフォールバックし、権限エラー等の I/O エラーはエラーとして返す（既存ファイルを空扱いして誤上書きしない）。
    - `src/storage/kvStore.ts` の `KvBackend` および直列化書き出しチェーンへ `state` 用の保存系統と `readSettings` を追加し、呼び出し側の同期 `kvStore` API は維持する。
    - レガシー削除に伴い、`CredentialsEnvelope.byosConfigSecret` の処理および関連単体テスト（`src/byos/config.test.ts`・`src/storage/kvStore.test.ts`）も整理する。
- **既存データからの移行**
  - 従来の `app.path().app_data_dir()`（`com.clesteria.fragmenta/`）に既存データがある場合の初回起動時マイグレーションを設ける。
  - 冪等性と安全性を保つため、新パス側に既にファイルが存在する場合は上書きしない（dotfiles を先に配置して初回起動した場合の保護）。
  - `snapshots/`・`images/`・`credentials.json`（Unix `0600` 維持）は新 data 側へ安全にコピー移行し、旧 1 行フラット `settings.json` は起動時の読み込みで自動解釈した直後に新スキーマの `settings.json`・`state.json`・`credentials.json`（`s3AccessKeyId` 分離済み）へ書き出して移行を完了させる。
- **Web 版との境界**
  - `import.meta.env.VITE_TAURI === 'true'` 時のみの保存先・永続化構造の変更とし、Web 版（`localStorage`）の動作・初期バンドルに影響させない。
  - `src/App.tsx` の `SettingsConflictDialog` 表示は JSX 側を `{import.meta.env.VITE_TAURI === 'true' ? (<Show when={pendingSettingsConflict()}>...</Show>) : null}` で囲み、`vite build` 出力から `SettingsConflictDialog` と関連文言が除去されることを保証する。
  - FOUC 防止ミラー `fragmenta_accent_v1` は `src/stores/themeStore.ts` から `localStorage` へ直接ベストエフォート書き込み（`typeof localStorage !== 'undefined'` ガード＋`try/catch`）し、`src/storage/kvStore.ts` の `THEME_MIRROR_KEYS` から除外する。Tauri 版で `state.json` の `extraKeys.fragmenta_accent_v1` へ書き出されること、および `hydrateKvStore` で誤消去されることを防ぐ。
- **ファイル仕分け・スキーマ（確定分）**
  - **`settings.json`（dotfiles 対象・`schemaVersion: 1` の構造化 JSON）**:
    - `workspaces`（`mode: 'remote'` のワークスペースのみ。`toWorkspaceRemoteMeta` を土台とし、`accent` を含む定義本体、使用中プロバイダの非機密リモート接続情報（`s3AccessKeyId` / `s3SecretAccessKey` 除外）、および共有表示設定 `preferences: { bundleChains, layoutMode }` を各要素内に統合する。BYOS リモート同期用の `WorkspaceRemoteMeta` には `preferences` を含めない）
    - アプリ全体設定（`theme`, `locale`）
    - `v1.9.4` の表示フォント設定（`fonts` 受け入れ余地）
  - **`state.json`（dotfiles 非対象・`schemaVersion: 1` の端末ローカル状態）**:
    - `activeWorkspaceId`
    - `workspaceOrder`: `settings.json` の `workspaces` と `state.json` の `localWorkspaces` を再結合する際の並び順を保持する ID 配列（未登録の外部追加 ID は末尾へ追加）
    - `localWorkspaces`（`mode: 'local'` のワークスペース定義およびその `preferences`。読み込み時に `settings.json` の `workspaces` と再結合する）
    - `workspaceStates`: `<workspaceId>` をキーとしたワークスペース単位の端末ローカル状態（`sortBy`, `autoSync`, `remoteMetaSynced`, `updatedAt`）。なお `settings.json` から除外する `syncFilePath` は読み込み時に `buildWorkspaceFilePath(id)` で決定論的に復元する
    - `v1.9.4` のズーム倍率受け入れ余地
  - 既存の `fragmenta_*_v1` キーと構造化 `settings.json` の相互変換は Tauri 実行時のみ `src/storage/kvStore.ts` 内で行い、Web 版（`localStorage`）には影響させない。
- **テスト**
  - Rust 側（`src-tauri/src/storage.rs` のパス解決・XDG 環境変数フォールバック（空文字・相対パス含む）・移行処理・既存ファイル非上書き・シークレット権限）に単体テストを追加する。
  - フロントエンド側（`src/storage/kvStore.ts` の整形・分離・再結合・旧形式マイグレーション・破損 JSON 保護と自動復帰・シークレット非混入・未知フィールド非保持・保存時およびフォーカス復帰時の再読込マージ・in-flight 重複実行抑止・無差分スキップ・`keep-app` / `use-file` / `cancel` 時のロールバック・`use-file` 適用時の既存 S3 シークレット保持・起動時破損復帰での既存リモート WS 除去と `theme`/`locale` 削除反映・`kvStore.removeItem` の Tauri/Web 経路・`hydrateKvStore` の `loadAll()` 例外フォールバック・`fragmenta_accent_v1` が `state.json` へ書き出されないこと・外部削除復元／アプリ削除除去・`preferences` / `theme` / `locale` キー削除反映、および `src/stores/viewPreferencesStore.ts`・`src/stores/themeStore.ts`・`src/stores/localeStore.ts` の非書き込み再同期）に単体テストを追加する。
  - Tauri E2E モック（`e2e/tauriMock.ts`）の `kv_load_all` 戻り値へ `state` を追加し、`kv_save_state` / `kv_read_settings` のモックハンドラを追加して、`e2e/tauri-smoke.spec.ts`（フォーカス復帰時の競合ダイアログ・英語固定ボタン・`Keep app` / `Cancel` / `Use file`・外部 `preferences` 変更のダイアログなし即時反映・起動時破損からの自動復帰・通知解除を含む）・`e2e/tauri-s3.spec.ts` 等がパスすることを確認する。

## 完了条件

- Linux / macOS で `$XDG_CONFIG_HOME/fragmenta/settings.json`（整形済み）と `$XDG_DATA_HOME/fragmenta/` 配下のデータ・状態ファイルが分離して読み書きされること。
- 機密情報（S3 シークレット・OAuth トークン等）が `settings.json` に含まれないこと。
- `fragmenta_accent_v1` が `state.json` の `extraKeys` へ書き出されないこと。
- Web ビルド（`vite build`）の出力に `SettingsConflictDialog` と関連文言が含まれないこと。
- 従来の `com.clesteria.fragmenta/` からの移行がデータ欠損なく動作すること。
- Web 版の保存・動作に影響がないこと。
- `npm run format:check`、`npm run lint`（または `npx eslint <変更対象>`）、`npm test`、`npm run build`、および `cargo test --manifest-path src-tauri/Cargo.toml` がパスすること。
- `src/storage/` の永続化契約を変更するため、`npm run build` 後に影響範囲の `--project=blink` E2E がパスすること。
