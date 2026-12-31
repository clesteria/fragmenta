# 短文付箋・動的タグ連結型ナレッジベース 設計書

## プロダクト概要と設計原則

### 目的

「短文の知識断片（付箋）」をフォルダなどの単一階層に縛られずに蓄積し、動的なタグ絞り込み（ファセット検索）・付箋同士の連結・関連付箋の自動発見によって探索・再利用できるパーソナルナレッジベースを構築する。

### コア設計原則

1. **保管と分類の分離**: 付箋に唯一の親やフォルダへの所属を要求しない。分類はすべて多対多のタグで行う。
2. **短文の独立性と軽快さ**: タイトルを持たず、1枚の付箋を 256 文字以内の最小単位とし、メイソンリーレイアウトで一覧・俯瞰できる。
3. **文脈の連結（分岐連結・DAG）**: 付箋同士の連続性や派生は、所属（親子）ではなく `next_note_ids` による有向非巡回グラフ（DAG）の連結で表現する。
4. **動的タグドリルダウン（ファセット検索）**: 静的なタグツリーを管理せず、選択中のタグ（パンくずリスト）や検索キーワードで絞り込まれた付箋群から「共起する別タグ」だけを動的に抽出して表示する。
5. **関連付箋の自動抽出**: 共通のタグをハブとして、関連する付箋を連結フォーカスビュー内の「関連」操作ボタン・ボトムシートから最大 50 件自動提示する。
6. **高いデータ可搬性と完全静的ホスティング**: 単一ワークスペースの `.json.gz`（Base64 画像付き）エクスポート／インポートおよび全ワークスペース一括順次エクスポートに対応し、バックエンドサーバーなしで静的ホスティング＋ユーザー自身の外部ストレージ（BYOS）で運用できる。

---

## 技術スタックとアーキテクチャ

### 技術スタック

| 領域                 | 採用技術・実装                                                                             | 備考・設計方針                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| フロントエンド       | SolidJS + TypeScript + Vite                                                                | `base: './'` でサブパス配置対応。SolidJS `lazy`＋`codeSplitting.groups` でチャンク分割。本番ビルド時に CSP メタタグを自動注入                                                                                                                                                                                                                                                            |
| スタイリング         | Tailwind CSS v4 + Lucide Solid                                                             | アイコンに Lucide Solid を使用                                                                                                                                                                                                                                                                                                                                                           |
| 状態管理・キャッシュ | SolidJS Stores（`src/stores/notesStore.ts`, `workspacesStore.ts`, `localeStore.ts` 等）    | 個人利用の規模（数百〜数千件）を前提とし、起動時にアクティブワークスペースの付箋・タグをクライアントメモリへキャッシュ。検索・タグドリルダウン・関連抽出はクライアント側の配列演算で処理                                                                                                                                                                                                 |
| Markdown 描画        | 自前ライト実装（`src/domain/markdown.ts`, `MarkdownRenderer.tsx`）                         | 段落・コードブロック・引用（直後行 `[url \| 作品 \| 著者]` による `<figure>` / `<figcaption>` 出典対応）・1 段リスト・`strong`（`**`）／`em`（`_`）マーカー強調・取り消し線・インラインコード・インライン引用（`""...""`/`""...""(url)`）・リンク／自動リンクに対応。生 HTML 解釈無効・URL スキームは `http:`/`https:`/`mailto:` / 相対パスのみ許可（`cite`属性は`http:`/`https:` のみ） |
| アーカイブ／圧縮     | Web 標準 `CompressionStream` / `DecompressionStream`（`gzip`）                             | 外部ライブラリ不要で `.json.gz` エクスポート・インポートを処理                                                                                                                                                                                                                                                                                                                           |
| テスト               | Vitest / Playwright                                                                        | Vitest で単体テスト、Playwright で Blink・WebKit・Gecko の 3 エンジン E2E テスト、および `e2e-bench/` で 500/1,000/2,500 件性能ベンチマーク（`npm run bench:e2e`）を実施                                                                                                                                                                                                                 |
| デスクトップ基盤     | Tauri 2 / Rust（`reqwest`, `tauri-plugin-dialog`, `tauri-plugin-opener`, `url`, `fontdb`） | オフライン起動・ローカルファイル永続化・ネイティブ HTTP 通信・システムブラウザ OAuth PKCE ループバック・OS ネイティブメニューバー（`Import`・ズーム・フルスクリーン・フォント設定・`About`）・保存ダイアログ経由エクスポートを提供。ビルド時定数 `VITE_TAURI === 'true'` で Web 版から分岐（`1.9.1` 時点では macOS `.app` で機能確認済み、Linux / Windows 実機確認は未実施）             |

### ハイブリッド言語方針と命名境界（`src/domain/i18n.ts`, `src/stores/localeStore.ts`）

- **UI 英語統一＋重要文章バイリンガル**: 操作ラベル・メニュー・ボタン・`aria-label`・見出し等の通常 UI は英語（Sentence case）で統一する。確認ダイアログ・免責事項（`DisclaimerModal`）・注意文・エラーメッセージ（`LocalizedError` / `resolveLocalizedErrorMessage`）・初期データおよびデモサンプルマニュアルは日英 2 言語切り替え（`Language` メニュー）に対応する。
- **初期ロケール解決**: `resolveInitialLocale` / `resolveRuntimeLocale` により `localStorage` → `VITE_DEFAULT_LOCALE` → `navigator.language` → `'en'` の優先順位でロケール（`'en' | 'ja'`）を決定する。
- **デモビルド限定表示（`VITE_IS_DEMO`）**: `VITE_IS_DEMO=true` のビルド時のみ、`import.meta.env.VITE_IS_DEMO === 'true'` の静的ガードにより以下を有効化する（未指定・`'true'` 以外の非デモビルドでは Rollup の Dead Code Elimination で除外する）。`<title>` への `[DEMO] ` プレフィックス重複なし付与（`src/domain/headMeta.ts`）、`TopActionBar.tsx` の常時 `DEMO` バッジ（クリックで注意通知を表示）、およびリロードごとの非永続常駐通知（`src/domain/demoNotice.ts` / `notificationsStore.pushPersistentNotification`、`alsoToast: true`、タイトル英語・本文日英併記）。
- **概念命名の境界**: データモデル・ドメイン・リポジトリ・ストレージ・ストア・フック層（`src/types/`, `src/domain/`, `src/repositories/`, `src/storage/`, `src/stores/`, `src/hooks/`）では `Note` / `notes` を用い、UI コンポーネント層（`src/components/`）および画面上の表記では `Card` / `card` を用いる。

### データアクセス抽象化と初期データ（`src/repositories/`）

- **リポジトリ抽象化**: `NoteRepository` インターフェース配下に、ブラウザ完結用の `LocalNoteRepository`（`IndexedDB` の `SnapshotStore`）と、外部ストレージ連携用の `ByosNoteRepository`（`IndexedDB` キャッシュ + リモート同期）を実装し切り替え可能とする。
- **初期ワークスペース・デモサンプルデータ投入**: ローカル保存モードの初回起動時（`SnapshotStore` 未保存時）は、`resolveRuntimeLocale()` で解決された言語（`'en'` / `'ja'`）に応じてビルド種別ごとに初期データを投入する。通常ビルドでは `initialData.ts`（`INITIAL_WORKSPACE_ID = 'deleteme'`、`getInitialWorkspaces(locale)` / `getInitialSeedData(workspaceId, locale)`）により単一ワークスペース `Tutorial`（連結なしの導入用 3 カード）のみを投入し、`VITE_IS_DEMO === 'true'` のデモビルドでは `demoWorkspaces.ts`（`getDemoWorkspaces(locale)`）および `demoData.ts`（`getDemoSeedData(workspaceId, locale)` / `getAllDemoSeedBundles(locale)`）により 3 つのサンプルワークスペース（操作ガイド `wsguide`、設定ガイド `wssettings`、マイクロブログ例 `wslog`）を投入する。

### 外部ストレージ連携・認証（`src/byos/`, `src/storage/`）

- **ローカルキャッシュ・永続化**: Web 版はブラウザ標準の `IndexedDB`（`IndexedDbSnapshotStore`, `IndexedDbImageStore`）と `localStorage` を使用する。Tauri デスクトップ版は `src/storage/storeFactory.ts` でストア実装を切り替え、OS アプリデータ領域に `TauriSnapshotStore`（`<workspaceId>__<sha256短縮ハッシュ>.json`）と `TauriImageStore`（画像ディレクトリ＋メタ情報）を保存する。設定・メタデータは同期ラッパー `src/storage/kvStore.ts` を介して起動時にハイドレートし、機密情報（OAuth トークン・S3 シークレットキー）を `credentials.json`（Unix 系では作成時から `0o600`）、端末固有状態（`activeWorkspaceId` / `workspaceOrder` / `localWorkspaces` / `sortBy` / `autoSync` 等）を `state.json`（XDG data/state 領域）、dotfiles 管理可能な非機密設定（テーマ・言語・リモートワークスペース定義・共有表示設定）を `settings.json`（XDG config 領域）へ分離してアトミック書き出しする（`public/theme-init.js` による FOUC 防止のため `fragmenta_theme_v1` / `fragmenta_accent_v1` のみ `localStorage` へベストエフォートでミラー同期）。フォーカス復帰時は `settings.json` の外部変更を再読込し、スキーマ解釈（`src/storage/settingsSchema.ts`）と 3-way マージ（`src/storage/settingsMerge.ts`）により競合時は `SettingsConflictDialog` で確認する（購読・再読込・競合解決の配線は `src/hooks/useTauriSettingsSync.ts` および `src/components/modal/TauriSettingsBridge.tsx` に分離し、Web ビルドでは除去する）。パストラバーサル（`..`・区切り文字等）は TS/Rust 双方で拒否する。
- **プロバイダ抽象化と通信トランスポート**: ワークスペース単位の `ByosConfig`（`mode: 'local' | 'remote'`, `provider: 'gitlab' | 's3'`）と `createRemoteStorageProvider` ファクトリ経由で `RemoteStorageProvider` 実装（`GitLabStorageProvider`, `S3StorageProvider` + `s3SigV4`）を生成する。外部 HTTP 通信は `src/byos/httpTransport.ts` で抽象化し、Web 版は `fetch`、Tauri 版は Rust `reqwest`（`src/storage/tauriHttp.ts` / `src-tauri/src/http.rs`）経由で実行して CORS 制約を回避する。各ワークスペース実体 `<workspace_id>/notes.json`（`WorkspaceDataFile` v3）および添付画像 `<workspace_id>/images/<image_id>.webp` を扱う。
- **認証・認可**: `ByosAuthClient`（`createAuthClient`）経由でプロバイダごとの認証ライフサイクル（GitLab: **OAuth 2.0 PKCE フロー**〔`client_secret` 不要〕、S3: アクセスキー認証）を扱い、取得した資格情報はクライアント内にのみ保持する（同一認証先ターゲットの資格情報はワークスペース間で再利用可能）。ローカル保存モードへ戻す際は該当資格情報をクリアする。

> [!NOTE]
> BYOS ではないサーバーバックエンド型（Cloudflare Workers / D1 / RDB 等）や将来の外部プロバイダ拡張などの検討事項は `docs/backlog/` 配下で管理する。

---

## データモデルと同期仕様

> [!IMPORTANT]
> 本アプリは、バージョン間の自動データマイグレーションを原則担保しない。ローカル・リモート双方にスキーマの破壊的変更が入る場合があるため、バージョンアップ前やデモ環境利用時は `Export` によるバックアップ取得を前提とする。

### コアエンティティ（`src/types/`）

#### `Note`

| フィールド                  | 型・形式                                                                           | 説明                                                                                                                       |
| --------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `id`                        | `string`（UUID）                                                                   | 付箋の一意識別子                                                                                                           |
| `user_id`                   | `string`                                                                           | 所有者識別子                                                                                                               |
| `next_note_ids`             | `string[]`                                                                         | 連結先の付箋 ID 配列                                                                                                       |
| `content`                   | `string`（Markdown）                                                               | 本文。レンダリング後の可視文字数ベースで最大 256 文字、生テキスト物理上限 2,048 文字                                       |
| `color`                     | `'default' \| 'red' \| 'amber' \| 'green' \| 'blue' \| 'purple' \| 'gray' \| null` | 背景色識別子                                                                                                               |
| `is_pinned`                 | `boolean`                                                                          | ピン留めフラグ                                                                                                             |
| `sort_order`                | `number`                                                                           | カスタム並び順（`pinned_sort_order` は旧データ互換のため読み込み時のみ保持し、書き込み・ソート時は `sort_order` に一本化） |
| `image_id`                  | `string`（任意）                                                                   | 添付画像 ID                                                                                                                |
| `created_at` / `updated_at` | `string`（ISO 8601 UTC）                                                           | 作成日時・更新日時                                                                                                         |
| `tags`                      | `Tag[]`                                                                            | 付与タグ配列（各要素は `id`, `user_id`, `name`）                                                                           |

#### `WorkspaceMeta`

| フィールド         | 型・形式           | 説明                                                   |
| ------------------ | ------------------ | ------------------------------------------------------ |
| `id`               | `string`           | 不変のランダム英数字または `'default'` 等              |
| `name`             | `string`           | ワークスペース表示名                                   |
| `icon`             | `WorkspaceIconKey` | プリセット識別子（未設定時はデフォルト `sticky-note`） |
| `byosConfig?`      | `ByosConfig`       | ワークスペース単位の外部ストレージ連携設定             |
| `showNoteDate?`    | `boolean`          | カード日付表示の有効／無効                             |
| `noteDateFormat?`  | `string`           | 一覧表示時の日付フォーマット                           |
| `focusDateFormat?` | `string`           | フォーカスビュー表示時の日付フォーマット               |
| `readOnlySortBy?`  | `SortBy`           | 閲覧専用モード時の標準ソート順                         |

#### `Deck` / `DeckConditions`

- 検索・ファセット条件の保存単位。`id`, `name`, `sort_order?`, `conditions` を保持する。
- `conditions` にはタグ名ベースの `includedTagNames` / `excludedTagNames`、`untaggedOnly` / `excludeUntagged`、`pinnedOnly` / `excludePinned`、`chainedOnly` / `excludeChained`、`searchQuery`、`mediaFilter` / `excludedMediaFilter`、`selectedColors` / `excludedColors`、他デッキ参照 `includedDeckIds` / `excludedDeckIds` を格納する。
- 再帰評価時の循環参照はドメイン・UI 双方で防止し、デッキ削除やタグ削除時は他デッキからの参照を自動クリーンアップする。

#### 同期用データ構造（`WorkspaceDataFile` / `ExportedNote`）

- `WorkspaceDataFile` は `{ version: 3, workspace: WorkspaceExportMeta, notes: ExportedNote[], decks?: Deck[] }` 形式とする。
- `ExportedNote` は `Note` の `tags` を `string[]`（タグ名配列）へ非正規化した形式とする。

### 認証・閲覧専用制御と公開モード

#### 未認証時（閲覧専用モード）

- **GitLab**: 公開リポジトリ API（Public リポジトリ＋`projectId` 指定）からデータを読み取って閲覧のみ許可する。リポジトリが非公開または見つからない場合はプロジェクト可視性を確認し、Private リポジトリ向けのログイン案内メッセージを表示する。
- **S3 互換**: Web ビルドでは `s3PublicUrl`（公開アクセス用ベース URL）が設定されている場合のみ、署名なし GET による閲覧専用表示を許可する。Tauri ビルド（`VITE_TAURI === 'true'`）では公開閲覧モード（`s3PublicUrl`）を無効化し、アクセスキー（`Access Key ID` / `Secret Access Key`）の設定を必須とする（`assertTauriS3CredentialsForSave`）。
- **操作制限**: 新規作成・一括選択・ワークスペース管理・付箋編集・削除・インポート・エクスポートなどの変更／構造系・データ系操作を無効化し、一覧カードクリック時のフォーカスビュー起動のみ許可する。

#### 認証済み時（編集可能モード）

- 各プロバイダの資格情報（GitLab PKCE トークン / S3 アクセスキー）を保持している場合のみ、作成・編集・削除・同期操作を有効化する。

#### 公開モード時のワークスペース制御とパーマリンク共有

- **ワークスペース絞り込み（`src/domain/appMode.ts`）**: `VITE_ENABLE_WORKSPACES=false` かつ公開モード時は、未認証状態においてワークスペース切替・管理 UI を非表示として `VITE_PUBLIC_WORKSPACE_ID` 単一ワークスペースへ絞り込む。公開ワークスペースの認証成功後は制限を解除し、ログアウト・認証失効・公開ワークスペース削除・別ターゲット変更時は再び絞り込み状態へ戻す。これらのモード判定は `resolveAppMode` に集約する。
- **パーマリンク共有（`?ws=<id>&note=<uuid>` / `?note=<uuid>`）**: `VITE_ENABLE_SHARE_LINK=true` が明示設定されている場合のみ共有ボタン／`s` キーおよびパーマリンク展開を有効化する（未同期変更 `hasPendingChanges` がある付箋は共有無効）。
- **パーマリンク展開**: クエリ付きアクセス時は全画面ロード待機（`PermalinkLoadingOverlay`）後に該当ワークスペース選択・`CardChainFocusModal` 直開きと `history.replaceState` によるクエリ除去を行う（存在しない ID 指定時はトースト通知して一覧へフォールバック）。

#### 同一オリジンでの旧ローカル設定と公開設定の混在

- 同一オリジン上で過去のローカル `localStorage` 設定とビルド時公開設定（`VITE_STORAGE_MODE=remote`・`VITE_PUBLIC_WORKSPACE_ID`）が混在する過渡的ケースについては、専用の競合検知モーダルは設けず、必要に応じてマニュアル／運用案内（不要データの `.json.gz` エクスポート退避やブラウザストレージの初期化）で吸収する。

### ローカル蓄積型トランザクションと競合制御（BYOS モード）

#### ローカル蓄積と手動同期フロー（`pushPendingChanges`）

付箋の作成・更新・削除・一括編集・並び替え・タグ設定変更は、まずローカル作業領域（IndexedDB）へ即座に蓄積し `hasPendingChanges = true` とする。手動同期実行時は以下の手順で処理する。

1. **最新リビジョンの pull**: リモートから最新データとリビジョン識別子（`X-Gitlab-Last-Commit-Id` / `ETag` 等）を取得する。S3 互換では `304 Not Modified` 応答の CORS ブロックを回避するため `If-None-Match` を送出せず常に `cache: 'no-store'` を指定し、一過性 `fetch` 失敗時は 1 回リトライする。リビジョン比較用 `revision` は Weak ETag プレフィックスを正規化する一方、更新・削除時の `If-Match` には生の Strong ETag のみを送出し、`PUT` 応答に `ETag` が含まれない場合は `HeadObject` で補完する。
2. **競合検知と通知**: 編集開始時の `baseRevision` と比較し、不一致の場合はトースト（見出しサマリ）と通知ベル（詳細説明および「最新を読み込む（ローカル変更を破棄）」／「ローカルの変更で上書きする」アクション、解消まで手動消去・一括クリア不可）で競合を通知する。
3. **バッチコミットによる push**: 競合がなければ、テキスト変更・画像差分（追加 `create` / 削除 `delete`、強制上書き時はリモート最新参照基準で差分算出）を `commitBatch` で 1 コミットにまとめて反映する。push は直列化キューおよび `localMutationGeneration` により、実行中の後続編集による未同期状態上書きを防止する。

#### ポーリング検知と変更破棄

- **変更破棄（`discardPendingChanges`）**: 未同期変更を破棄してリモート最新へ巻き戻し、変更破棄・競合解決時のローカル未同期画像をクリーンアップする。
- **未同期変更なしのポーリング**: オンライン・モーダル非表示時は 30 秒間隔の軽量ポーリングでリモート更新を検知・反映する（同一リビジョン時はローカル再書き込みをスキップし、同時実行中の `syncFromRemote` は重複実行を抑止する）。
- **未同期変更ありのポーリング**: ローカル状態を変更しない読み取り専用チェックのみを行い、リモート更新を検知した場合は警告通知（Toast＋通知ベル）で知らせる（同一警告の重複や毎回の再ダウンロードは抑止し、保存・破棄で解消）。

#### S3 互換ストレージの自動同期（`byosSyncStore.ts`）

- **対象条件**: 書き込み認証情報を持つ S3 設定かつオート Sync が有効（既定 ON、ローカル設定保存）の場合のみ稼働する（公開 S3 や他プロバイダは対象外）。
- **実行タイミング**: 未同期変更があり非抑止状態（オンライン・可視状態・同期非実行中・削除 Undo 猶予外・モーダル非表示・コンフリクトなし）が成立してから 5 秒のデバウンスで自動 push を実行する（稼働中は `PendingSyncToast` を非表示）。
- **再試行と救済**: `visibilitychange` 復帰時・`isSyncing` 解除時に再スケジュールし、デバウンス発火時の早期スキップや一時エラーも 30 秒ポーリングで再試行・救済する。
- **エラー停止と通知**: 一時エラーは 2 回連続失敗で、`RemoteAuthError` 検知時は即座に自動同期を停止し、いずれも競合通知と同じ形式のベル通知（消去不可・初回トースト・手動同期／破棄アクション付き）を出す。設定再保存・手動同期成功・未同期変更解消・ワークスペース切替でクリアする。

#### 部分失敗・競合解消・認証失効・保存先切替時の状態整合

- **画像先行 PUT 後の JSON PUT 失敗／競合**: S3 等の非原子ストレージでは、再試行経路でアップロード済み画像をロールバック削除せず冪等再送で収束させ、競合解消待ちの間は画像を保持する。「リモート優先」または「破棄」確定時はローカル未同期画像を削除し、先行アップロードされた未確定画像（`stagedRemoteImageIds`）があればリモートからもロールバック削除する。
- **JSON PUT 成功後の後続処理失敗**: 不要画像削除等の後続処理が失敗した場合は `RemotePartialSyncError` で更新済みリビジョン（`baseRevision`）を反映しつつ `hasPendingChanges = true` を維持し、警告通知の上で再試行可能とする。
- **認証失効・PKCE 失敗**: 401 認証失効（`RemoteAuthError`）および PKCE 失敗時はローカルスナップショット・`hasPendingChanges`・既存設定を一切消去せず保持し、再認証を促す状態へ遷移する。
- **ワークスペース切替・保存先変更時の確認**: 未同期変更を保持したままワークスペースを切り替える場合や設定画面を開く場合は `WorkspaceSwitchConfirmModal` で同期または破棄を確認する。リモート設定画面（`WorkspaceRemoteModal`）でリモート保存先から別保存先・ローカルへ切り替える場合（`shouldConfirmStorageTargetSwitch`）は `.json.gz` エクスポート退避付きの確認ダイアログを経由させる。

#### 未認証リモート Workspace 時の管理・認証導線

- `canManageWorkspaces` を `canSwitchWorkspaces` に揃え、未認証リモート Workspace（閲覧専用状態）でもワークスペース管理モーダル・サイドバーの切り替え／管理操作を維持する。未認証リモート Workspace の間は `hasPendingChanges` を抑止する。
- 通常モードかつ未認証リモート時の認証・設定導線（`openStorageOrAuthSettings`）は、Web 版では `PublicAuthModal` を経由し、Tauri 版では `PublicAuthModal` を経由せず対象 Workspace の `WorkspaceRemoteModal`（`mode: 'edit'`）へ直結する。

#### 既存リモート Workspace への ID 指定接続

- `WorkspaceModal` の操作を「`Create workspace`（ローカル新規作成のみ：`WorkspaceBasicModal`）」と「`Connect remote`（既存リモート接続のみ：`WorkspaceRemoteModal`、`allowLocal={false}`）」に分離し、一覧行のアクションメニューから `Basic settings` / `Remote settings` / `Copy ID` / `Delete` を呼び出す。ローカルからリモートへの昇格・設定変更は `Remote settings`（`allowLocal={true}`）で行う。
- `Connect remote` では 1〜12 文字小文字英数字（`^[0-9a-z]{1,12}$`、予約語除外）の `Target Workspace ID` を必須とする。ローカル `workspaces()` に同 ID が存在する場合は使用中の既存ワークスペース名を示して登録を止める。
- 未存在時は接続先・認証確立後（GitLab OAuth PKCE 未認証時は仮接続状態を `sessionStorage` へ保持してリダイレクトし、コールバック後に確認）に `<id>/notes.json` の存在とスキーマを検証する。
- リモートに存在すればリモート側 `workspace` メタデータ（名前・アイコン・表示／閲覧専用設定。名前未存在時は `targetId` を仮名）を優先採用して接続する。存在しない場合はローカライズ済みエラーを throw して中断し、モーダル内 `formError`（Web 版 OAuth リダイレクト復帰時は `authError` 通知）へ表示する。

---

## コアドメインロジック仕様（`src/domain/`）

UI コンポーネントから独立した純粋関数群として実装し、単体テストで検証する。

### 動的ファセット絞り込み（`facet.ts`）

#### 絞り込み処理（`filterNotes`）

1. `untaggedOnly` が有効な場合は、タグを 1 つも持たない付箋のみを抽出する。
2. `selectedTagIds` が指定されている場合は、選択されたすべてのタグを保持する付箋（AND 条件）を抽出し、`excludedTagIds` に含まれるタグを持つ付箋を除外する。
3. `mediaFilter` / `excludedMediaFilter`（`'with_image' | 'without_image'`、`without_image` は旧データ互換）、`chainedOnly` / `excludeChained`（`collectLinkedNoteIds` による連結グループ判定）、および `selectedColors` / `excludedColors`（カラー含む・除外条件）を適用する。
4. `searchQuery` が空でない場合は、`content` に部分一致（大文字小文字区別なし）する付箋にさらに絞り込む。

#### サイドバー用タグ集計（`extractTagFacets`）

- 絞り込まれた `filteredNotes` が持つタグから `selectedTagIds` を除外し、「出現付箋数降順 → タグ名昇順」でソートして返す。

### 分岐連結（DAG）構築と整合性保証（`chain.ts`）

#### 一覧用ヘッド・連結群構築（`buildNoteChains` / `splitAndSortNoteChains`）

1. 表示対象 `notes` 内で、他のどの付箋の `next_note_ids` からも参照されていない付箋を「ヘッド（先頭）」とみなす（フィルタにより親が除外された場合は、残った子付箋がヘッドとなる）。
2. 各ヘッドから BFS で到達可能な子孫付箋を収集し、`NoteChain`（`[head, ...descendants]`）を構築する（訪問済み `Set` により無限ループを防止）。
3. `custom` 時はピン留めによる先頭固定を行わず、単一の `sort_order` 昇順（未設定は末尾＋更新日時降順）でソートする。日時順（`updated_at_desc` / `updated_at_asc` / `created_at_desc` / `created_at_asc`）時はピン留めグループ・通常グループに分割し、ピン留めグループを先頭に配置した上で各グループを独立にソートする。

#### 循環参照防止バリデーション（`getExcludedNextNoteIds`, `wouldCreateCycle`）

- 付箋 $X$ の連結先を選択・更新する際、$X$ 自身および $X$ から `next_note_ids` を逆向き（上流）に BFS で辿って到達可能なすべての先祖付箋を除外・拒否する。

#### 中間付箋削除時の繋ぎ直し（`relinkNotesOnDelete` / `deleteNotesAndCleanLinks`）

- 付箋を削除する際、親付箋の `next_note_ids` から削除対象 ID を除き、削除対象が持っていた `next_note_ids` を重複なくマージして引き継ぐ。

### 関連付箋抽出（`related.ts`）

- `targetNote` と共通のタグを 1 つ以上持つ他付箋を抽出し、「共通タグ数降順 → `updated_at` 降順」でソートして返す（UI 上は上限 50 件を表示）。

### 本文文字数制限・サマリー・Markdown URL 検証（`content.ts`, `markdown.ts`）

- `extractRenderedNoteText` / `countRenderedNoteChars` により Markdown 構文記号および `[label](url)` / `""...""(url)` / 出典メタ行の URL 部分を除外したレンダリング後テキストを Unicode コードポイント単位で計測し、可視文字数 256 文字（`MAX_NOTE_CONTENT_LENGTH`）を上限として検証する。
- 生テキストの物理長には `MAX_NOTE_RAW_LENGTH`（2,048 文字）のハードガードを設け、クライアント保護と保存時バリデーションを行う。
- `sanitizeMarkdownUrl` / `sanitizeCitationUrl` により危険な URL スキームおよび不正な出典 URL を無害化する。

### データエクスポート・インポートと空間分離（`export.ts`, `importData.ts`, `remoteMigration.ts`）

#### 空間分離とローカル→外部移行

- `local`（`IndexedDB` の `SnapshotStore`）と `remote`（`IndexedDB` キャッシュ＋外部ストレージ）のデータ空間は独立して管理される。
- `local` から `remote` へ初めて切り替える際は `remoteMigration.ts` によりローカルデータの有無を確認し、「移行して切り替え」「移行せず切り替え」を選択できる。

#### 単一ワークスペース `.json.gz` と全件順次エクスポート

- `buildWorkspaceJsonGzExport` により `workspace`, `notes`, `decks`, Base64 Data URI 埋め込み `images` を gzip 圧縮して出力する。
- `WorkspaceModal` からは全ワークスペースの `.json.gz` を一括順次ダウンロードできる。

#### インポート

- `parseImportedWorkspaceJsonGz` / `parseImportedWorkspaceJson` により検証・復元する。
- `.json.gz` は圧縮後 100 MB・展開後総量 500 MB を上限とし、ワークスペース ID・`imageId` の不正や許可外画像 MIME（SVG 等）を検出した場合は Fail-Close でエラー中断する。
- 「ローカル保存へインポート」（外部連携中の同一 ID へのインポート時のみ連携を解除し、別 ID の場合は現在の連携を保ったままローカル Workspace として追加・選択）に加え、認証済み外部連携時は「外部ストレージへ直接インポート（リモート反映の上、必要に応じて新規 Workspace として一覧へ登録）」を選択できる。

### データモデルの不変条件・孤立データ回収（`noteIntegrity.ts`, `protectedImages.ts`）

#### 不変条件と正規化（インポート時 vs 既存データ読込時）

- 不正な付箋背景色（`color`）は既定色 `'default'` へフォールバックし、存在しない付箋 ID を指す `next_note_ids` や不正なタグ要素は自動削除する。
- 自己参照・循環参照および不正な日付文字列（`created_at` / `updated_at`）について、インポート時（`validateAndNormalizeImportedNotes`）はバリデーションエラーとして拒否する。
- 既存ストレージ（IndexedDB）読込時（`rescueStoredNotes`）は起動不能を防ぐため、自己参照・循環参照の除去および日付フォールバック（片方が有効なら引き継ぎ、両方不正な場合のみ現在時刻）で自動救済した上で警告トーストを通知する。

#### 孤立画像 Blob の保護と回収

- 付箋削除・画像解除・ワークスペース削除時には、`getProtectedImageIds` により他ワークスペースや未同期 BYOS スナップショットで参照されていないことを確認した上でローカル画像 Blob を即座に削除する。
- 起動時およびインポート完了時には `collectOrphanedImages` を実行し、保護対象外の孤立画像 Blob をガベージコレクションする。

#### ワークスペース削除時の付随データ掃除

- ワークスペース削除時には、紐づくスナップショット（付箋・タグ・デッキ）・画像参照およびスコープ別ソート設定（`fragmenta_sort_prefs_*`）を即座に削除する。

---

## セキュリティ対策

### プロジェクト全体のセキュリティ対策

本アプリはバックエンドサーバーを持たない完全静的 SPA（`base: './'`）＋個人用 BYOS（Bring Your Own Storage）構成を前提とし、以下の多層防御を実施している。

#### Markdown・DOM の XSS 防御（`MarkdownRenderer.tsx`, `src/domain/markdown.ts`, `public/theme-init.js`）

- 軽量 Markdown パーサ（`src/domain/markdown.ts`）および `MarkdownRenderer.tsx` により生 HTML の解釈を無効化し、`sanitizeMarkdownUrl` でリンク先 URL スキームを `http:` / `https:` / `mailto:` / 相対パスのみに、`sanitizeCitationUrl` で `cite` 属性および出典リンク URL を空白不許可・`new URL()` 検証済みの `http:` / `https:` のみに制限している。`dangerouslySetInnerHTML`、`eval`、`innerHTML`、`document.write` 等の危険な DOM 操作は使用しない。
- `public/theme-init.js` では `localStorage` のテーマ設定値（`'system' | 'light' | 'dark'`、未設定・不正値時は `'system'`）およびアクセントカラー設定値（`'red' | 'amber' | 'green' | 'blue' | 'purple' | 'gray'`、未設定・不正値時は `'red'`）のみを参照し、初期描画時の `data-theme` / `data-accent` を同期適用する。

#### BYOS 通信・認証制御（`src/byos/config.ts`, `src/byos/oauthPkce.ts`, `src/byos/s3SigV4.ts`）

- `validateByosUrl` により `gitlabUrl` / `s3Endpoint` / `s3PublicUrl` のスキームを原則 `https:` のみに強制し（ローカル開発用途の `localhost` / `127.0.0.1` / `[::1]` に限り `http:` を許可）、設定保存・読込・OAuth PKCE リダイレクト直前・各 API リクエスト発行前に検証する。
- `validateS3BucketName` により `s3Bucket` を AWS S3 準拠（3〜63 文字、小文字英数字・`.`・`-` のみ、先頭末尾は英数字、`..` 禁止、IPv4 形式禁止、`allowEmpty` 対応）で検証する。設定保存時（`sanitizeByosConfigForSave`）および URL 構築時（`S3StorageProvider.buildObjectUrl`）は `s3ForcePathStyle` にかかわらず検証し、読込時（`getDefaultByosConfig` / `normalizeByosConfig`）は `sanitizeLoadedS3Bucket` で不正値を空文字へフォールバックする。`resolvePublicWorkspaceEnvConfig` では `VITE_S3_BUCKET` が非空かつ不正な場合に公開モードを無効化して警告を返す。
- GitLab 連携は Web Crypto API（`crypto.getRandomValues`, `SHA-256`）を用いた OAuth 2.0 PKCE（`S256`）と `state` 検証を実装し、Web 版ではコールバック処理後に `history.replaceState` で URL から `code` / `state` を除去する。Tauri デスクトップ版では `127.0.0.1` のループバック一時サーバーとシステムブラウザ起動で認可コードを受け取り、トークン交換・リフレッシュは Rust 経由 HTTP トランスポートで行う。GitLab 側の OAuth Application に登録する Redirect URI は、Web 版が配信 URL（`origin + pathname`）、Tauri デスクトップ版が固定ポートの **`http://127.0.0.1:49371/callback`** となる（ループバック内のためルーターのポート開放は不要）。S3 互換ストレージは Web Crypto API による SigV4 署名を使用する。
- `VITE_*` 環境変数にはビルド時バンドル埋め込みを前提として API シークレット等の機密値を含めない。

#### インポートデータ検証・DoS 耐性（`src/domain/importData.ts`, `src/domain/image.ts`）

- `.json.gz` インポート（`parseImportedWorkspaceJsonGz`）は圧縮後 100 MB・展開後総量 500 MB を上限とし、展開時の実バイト数も計測して超過時は中断する。
- `validateSafeRelativePath`・`validateSafeImageId`・`validateWorkspaceId` によりパストラバーサル（`..`、バックスラッシュ、先頭 `/`、ドライブレター、制御文字）を遮断する。`validateSafeImageId` は `src/domain/image.ts` に統一し、インポート検証に加えてリモート `notes.json` パース（`parseExportedNotesJson` / `parseWorkspaceDataJson`）および画像パス構築（`buildImageFilePath`）でも検証する。既存保存データの整合性修復（`rescueStoredNotes`）では無効な `image_id` を除去し、警告メッセージを返す。
- 画像添付（`validateImageFile` / `processImageToWebp`）およびインポート Data URI 変換（`dataUriToBlob`）は JPEG / PNG / WebP / GIF のみ許可し、SVG 等を拒否する。

#### 外部 API エラーサニタイズ（`src/byos/remoteStorage.ts`）

- `sanitizeRemoteErrorDetail` / `buildRemoteApiError` により、非 2xx 応答の HTML エラーページや生レスポンス全文をそのまま露出させず、ステータスコードと構造化フィールド（JSON `error` / `code` / `error_description` / `message`、S3 XML `<Code>`）のみを制御文字除去・最大 120 文字制限付きで抽出する。

#### ビルド時 `<meta>` CSP・Referrer 制御とホスティング層セキュリティヘッダ（`index.html`, `vite.config.ts`）

- `index.html` に `<meta name="referrer" content="no-referrer">` を定義し、Web 版の本番ビルドでは `cspMetaPlugin`（`apply: 'build'`）により `dist/index.html` 先頭へ `<meta http-equiv="Content-Security-Policy">` を注入する。Tauri デスクトップビルド時は `<meta>` CSP 注入をスキップし、`src-tauri/tauri.conf.json` の `app.security.csp` で一元管理する（IPC 通信の二重適用ブロック防止）。
- 適用ディレクティブは `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data: https:; connect-src 'self' https:; object-src 'none'; base-uri 'self'; form-action 'self'` とし、`'unsafe-inline'` を許可しない（動的スタイルは SolidJS `style={{ ... }}` による CSSOM 操作のみで完結）。
- HTML `<meta>` タグでは `frame-ancestors`、`X-Frame-Options`、`X-Content-Type-Options` が無効となるため、特定ホスティング固有ファイル（`public/_headers` 等）をビルド成果物へ同梱せず、配信環境側で `Content-Security-Policy`（`frame-ancestors 'none'` を含む）、`X-Frame-Options: DENY`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer` を設定することを推奨する（設定例は `README.adoc` を参照）。
- GitLab Pages 単体（`*.gitlab.io`）のようにカスタム HTTP レスポンスヘッダを付与できない環境ではクリックジャッキング対策等が効かない制約があるため、厳格な運用では CDN / リバースプロキシ併用を推奨し、制約を許容できるテスト・デモ用途等では `<meta>` による防御のみで運用可能とする。

### OWASP Top 10 観点での確認方針

設計変更・外部連携追加・インポート／描画処理の改修や定期点検の際には、**OWASP Top 10 (2021)** の 10 カテゴリを基準として脅威と対策の妥当性を確認する。完全静的 SPA＋個人用 BYOS というアーキテクチャ上、サーバー側での制御が成立しない項目については、リスクの所在と受容条件・運用上の前提を明確にする。

### OWASP Top 10 (2021) 対策の現状評価

| カテゴリ                                             | 現状評価                     | 実装状況・設計前提・残存留意点                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A01: アクセス制御の不備**                          | 良好（外部委譲）             | アクセス制御は外部ストレージ（GitLab / S3 互換）側に委譲。インポート・リモート `notes.json` 読込・画像パス構築時のパス・ID 検証（`validateSafeImageId` 統一）、`validateS3BucketName` による S3 バケット名形式検証、および BYOS リクエスト時の `encodeURIComponent` によりパストラバーサルや不正 URL 構築を遮断。GitLab OAuth の `scope: 'api'` は全リポジトリ権限となるため、専用アカウントまたは自己ホスト環境での利用を前提としている。                                                                |
| **A02: 暗号化の失敗**                                | 制約受容（対策済＋構造制約） | `validateByosUrl` により原則 `https:` を強制し、SigV4・PKCE には Web Crypto API を使用。OAuth トークン・S3 キーの `localStorage` 平文保存は静的 SPA の構造的制約として受容しており、XSS 防御と端末・ブラウザプロファイル非共有を前提とする。                                                                                                                                                                                                                                                              |
| **A03: インジェクション**                            | 良好（極低リスク残存）       | Markdown サニタイズ、生 HTML 無効化、`dangerouslySetInnerHTML` 等不使用、PKCE リダイレクト前の URL スキーム検証により XSS・オープンリダイレクトを抑止。残存留意点として、ビルド時環境変数 `VITE_FAVICON_URL` を扱う `buildFaviconAttrs` はスキーム検証未実施（開発者設定値のため影響は極めて低い）。また `sanitizeMarkdownUrl` は `//` 始まりのプロトコル相対 URL を通過させるため、外部オリジン遷移時に `target="_blank"` / `rel="noopener noreferrer"` が付与されない（XSS にはならず同タブ遷移のみ）。 |
| **A04: 安全でない設計**                              | 良好（低リスク残存）         | `.json.gz` インポートの圧縮前／展開後サイズ上限と画像 MIME 制限を実装。非圧縮 JSON 単体読込（`parseImportedWorkspaceJson`）には入力サイズ上限がなく、極端に巨大な JSON 読込時のメモリ消費リスクがわずかに残る。                                                                                                                                                                                                                                                                                           |
| **A05: セキュリティの設定ミス**                      | 良好（運用前提あり）         | 本番ビルドへ `script-src 'self'` / `style-src 'self'` / `connect-src 'self' https:` 等の厳格な `<meta>` CSP を自動注入（ローカル開発 `http://localhost` 接続は本番 CSP 適用時にはブロックされる安全側の挙動）。クリックジャッキング対策等はホスティング環境側の HTTP レスポンスヘッダ設定が前提となる。                                                                                                                                                                                                   |
| **A06: 脆弱で古いコンポーネント**                    | 概ね良好（要定期確認）       | ランタイム依存は最小限に抑え、CI での監査自動化は運用方針上見送っている。dev 依存のみの脆弱性対応は考慮せず、配布物に影響する依存パッケージ更新時や定期確認時に `npm audit --omit=dev` で照合することを前提とする。                                                                                                                                                                                                                                                                                       |
| **A07: 識別と認証の失敗**                            | 良好                         | OAuth 2.0 PKCE（`S256`）＋`state` 検証＋ワンタイム破棄＋URL クリーンアップ＋`authorizeUrl` 検証を実装。`handlePkceCallback` 内の `JSON.parse(pendingRaw)` も関数内の `try-catch` で捕捉し、破損時はセッション未検出としてローカライズエラーを返す。                                                                                                                                                                                                                                                       |
| **A08: ソフトウェアとデータの整合性の不備**          | 良好                         | インポート・リモート読込時のワークスペースメタデータ・画像 MIME・`image_id`・`workspace_id`・`s3Bucket` の形式検証および整合性修復を単体テスト付きで維持している。公開モード環境変数（`VITE_S3_BUCKET` 等）の不正値時は警告付きで無効化する。                                                                                                                                                                                                                                                             |
| **A09: セキュリティログとモニタリングの不備**        | 良好（静的 SPA 前提）        | `sanitizeRemoteErrorDetail` によりエラー応答から HTML や長文・制御文字を排除し、安全なエラーコード等のみを UI へ通知する。集中監査ログは持たず、アクセス記録は外部ストレージ側のログに依存する。                                                                                                                                                                                                                                                                                                          |
| **A10: サーバーサイドリクエストフォージェリ (SSRF)** | 該当リスク極小               | サーバー側リクエスト処理が存在せず、クライアント `fetch` 先も `validateByosUrl` で `https:`（および開発用 `localhost` 系）へ、`validateS3BucketName` でホスト名・パス構造が AWS S3 準拠形式へ制限されているため、LAN 内平文 HTTP サービスへのプローブや意図しない接続先・パスへの誘導を抑止している。                                                                                                                                                                                                     |

---

## UI/UX レイアウト仕様

画面は左サイドバーと右メインエリアの 2 ペインレイアウトで構成する。

### 左サイドバー（`Sidebar.tsx`）

- モバイル版ドロワーの開閉時は左端スライド＋バックドロップフェード、PC 版折りたたみ時は幅スライド遷移後にミニサイドバーへ切り替える。
- タグ・デッキ・組み込みフィルタの絞り込み／除外操作ではモバイルドロワーを自動で閉じず連続選択を可能とする（ワークスペース切替・モーダル起動時およびバックドロップ／閉じるボタン操作時は閉じる）。

#### ヘッダー（`SidebarWorkspaceSection.tsx`）

- ボーダーなしのワークスペース切り替えドロップダウン（アクセントカラー連動アイコン・未同期インジケータドット・末尾の `Workspace` 管理項目付き。未認証の `VITE_ENABLE_WORKSPACES=false` 公開モード時は非表示）と、PC 折りたたみ／モバイル閉じるボタン（`PanelLeftClose`）を配置する。

#### 組み込み属性フィルタ（`SidebarBuiltinFilters.tsx`）

- 最上段へ見出しなしで `Untagged`（0 件時非表示）・`Pinned`（0 件時 Disabled）・`Chained`（0 件時 Disabled）・`Image`（0 件時 Disabled）を縦リスト配置し、1 件以上表示時は `Decks` との間に区切り線を入れる。
- 左クリックで Include、右クリック／長押しメニューで Include / Exclude を切り替えできる。

#### デッキ一覧（`SidebarDeckSection.tsx`）

- 保存済みデッキのクリック適用、右クリック／長押しメニューでの絞り込み・除外・上下移動・編集・削除、および新規作成モーダル起動を提供する（閲覧専用時は絞り込みのみ許可。現在条件からの保存はパンくずのコンテキストメニュー／モバイル `Add deck` ボタンから実行）。
- `Include` / `Exclude` で選択中のデッキは `Tags` と同様に一覧から非表示となり、`FilterBreadcrumbBar` のチップから解除する（全件選択時も `Decks` 見出しは残す）。デッキが 1 件でも選択中の間は右クリックメニューの `Move up` / `Move down` を非表示にする。
- 可変領域全体の約 1/3 を上限にスクロール表示する。

#### 動的タグ一覧（`SidebarTagList.tsx`）

- 共起タグ一覧を表示し、右クリック／長押しメニューによる除外・インライン `Rename`（正規化名で既存タグと重複時は大文字・小文字のみの変更を含め `ConfirmDialog` で確認し統合／更新）・削除を提供する。
- `Manage tags` モードでは選択強調による 1 件選択時 `Rename`・一括削除を提供する。

#### 下部固定カラーフィルタ（`SidebarQuickFilters.tsx`）

- カラー 7 色スウォッチを常時展開で下部へ固定配置し、クリック絞り込み／右クリック・長押し除外に対応する。

### 右メインエリア

#### 上部アクションバー（`TopActionBar.tsx`）

メイン領域と同色の背景（`--th-header-bg`）で下端ボーダーを排し、以下の要素を配置する。

- **モバイルサイドバー起動ボタン**: `PanelLeftOpen` アイコン。
- **検索トリガーボタン（虫眼鏡）**: クリック／タップで開閉トグルし、PC 時は検索バー、モバイル時は検索入力＋適用中条件チップの折り返し一覧メニューをトップバー下へフローティング展開する。検索クエリ入力中・モバイル条件適用中はアクセント色＋インジケータ／件数バッジを表示する。
- **カード件数表示**: PC 時はソートボタン左にテキストのみ改行表記、モバイル時はトップバー中央に通常テキスト表記。
- **ソートメニューボタン**: 単一ソート順（`Custom` / `Updated` / `Created`）の切替ポップオーバーを表示する。閲覧専用時はワークスペース設定 `readOnlySortBy` または未指定時 `VITE_READONLY_SORT_BY` 固定で無効化する。`Custom` 選択時は全件表示中かつ編集可能時に一覧上での選択カード D&D（直前割り込み、非タッチ環境）および `BulkActionBar` の `Move`（`Top` / `Bottom`）で並び替える。
- **表示・操作メニュー（`Menu` アイコン）**:
  - 最上部に `About`、2 番目に `Notifications`（継続的なエラー／警告が 0 件時は `disabled`、1 件以上時はメニューボタンに件数バッジを表示しボタン付き通知を含む場合はメニューボタンを `danger` 色で強調）を配置する。
  - 連結カードの束ね表示トグルスイッチ、PC 時レイアウト切替、`Language` 切替（`EN / JA`）、カラーテーマ切替（`System / Light / Dark`）、アクセントカラー選択（現在色ボタンから 6 色丸スウォッチサブポップオーバー展開、既定 `red`）を提供する。
  - エクスポート（`.json.gz`）・インポート（いずれも閲覧専用時は非表示）、保存先状態表示、手動同期ボタン、公開モード時のログイン（`PublicAuthModal`）または編集可能・リモート設定時の現在ワークスペース設定ショートカットアイコンを配置する（S3 書き込み設定時の `Auto sync` 切替はリモート設定モーダル内に配置）。

#### パンくずバー（`FilterBreadcrumbBar.tsx`）

- **配置**: PC（`md:` 以上）では `TopActionBar` 中央（`min-w-0 flex-1`）へ統合してヘッダー高さを 1 行固定とし、モバイル（`< md`）では虫眼鏡フローティングメニュー内の折り返し横並びチップ一覧として表示する。ヘッダーラッパー下端にはスクロール境界用のフェードグラデーション（`.top-header-fade`）を設ける。
- **表示内容**: 全解除ボタン（`X`、`danger` 色）と個別解除チップを備え、適用中の含む・除外条件（デッキ・タグ・カラー・画像有無・連結・未分類）を表示する（`Exclude` チップは通常色＋`Ban` アイコンで識別）。
- **チップ表現と操作**: PC 版は左端凹み形状（`.filter-chip-concave`）＋塗りつぶしチップの連結構造（`-space-x-1`）とし、横スクロール時は増減スライドアニメーションおよび右端フェードマスクを表示する。チップのシングルクリックで個別解除（ホバー時は取り消し線表示）、`All clear` 押下時は検索クエリを含む全条件を一括解除する（モバイル時は検索フローティングメニューも閉じる）。
- **デッキ保存**: 現在条件の `Deck` 保存は PC 版ではチップ実幅上の右クリックメニュー、モバイル版では `Active filters` 横の `Add deck` ボタンから起動する。

#### メイソンリー／リストグリッド（`MasonryGrid.tsx`, `CardItem.tsx`, `CardChainUnit.tsx`）

- **レイアウトとスクロール**: スクロールコンテナに `scrollbar-gutter: stable both-edges`（`.notes-scroll-container`）を適用し、絞り込みによるスクロールバー表示・非表示切り替え時の横幅ガタつきを防止する。メイソンリー表示時は実測高さ（未計測時は概算値フォールバック）に基づく低い列優先配置と段階的描画（無限スクロール、`useInfiniteScroll`）を行う。
- **連結表示と並び順**: 連結付箋を束ねる表示（標準）と束ねず個別展開するフラット表示の切り替えに対応する。Pinned／通常のグループ分割・折りたたみは行わず、日時順では同一一覧内で Pinned を先頭へ優先配置した上で各群内を整列し、カスタム順（`custom`）では Pinned の先頭固定を行わず単一の `sort_order` 順（未設定は末尾＋更新日時降順）で整列する。なお、ピン留め切り替え（`bulkUpdatePinned`）では `updated_at` を更新せず、`sort_order` 未設定カードでもピン留め操作で位置が変動しないようにする。ソート順は `更新日時（新しい順／古い順）` / `作成日時（新しい順／古い順）` / `任意`（閲覧専用時は `readOnlySortBy` または `VITE_READONLY_SORT_BY`〔既定 `custom`〕固定、編集可能時は端末ローカル設定 `localStorage` を優先）とする。
- **カード表現と日付表示**: テーマ標準背景＋左端 `6px` カラーボーダーで表現し、連結ヘッドには左上メタデータ行の先頭へ連結アイコンを表示する（非束ね表示時も連結関係を持つ付箋に連結アイコンを表示）。ワークスペース設定 `showNoteDate`（未指定時は `VITE_SHOW_NOTE_DATE=true`）が有効な場合はメタデータ行の上（連結付箋の前後一覧では本文直前の同行）に、一覧では `noteDateFormat`（未指定時は `VITE_NOTE_DATE_FORMAT`、既定 `%Y/%m/%d(%a)`）、フォーカスビューでは `focusDateFormat`（未指定時は `VITE_FOCUS_NOTE_DATE_FORMAT`、既定 `%Y/%m/%d(%a) %H:%M:%S`）で `created_at` を表示する。
- **選択・ホバー・カーソル・フォーカス制御**:
  - 一覧 Card はテキスト選択および長押しコールアウトを抑止し（本文内リンクの標準コンテキストメニューのみ許可）、編集可能時はシングルクリックで選択／解除トグル（押下時は背面枠・画像サムネイルのみ縮小し文字は固定）、閲覧専用時はシングルクリックで連結フォーカスビューを起動する。フォーカスビューの中央 Card は本文領域（`.markdown-body`）のみドラッグ選択および長押しコールアウトを許可し（タグチップ・日付等は選択不可）、本文からカード外へドラッグ終了した場合はモーダルを閉じない。
  - フォーカスビューの中央 Card は本文（`.markdown-body`）のみドラッグ選択および標準コンテキストメニュー（コピー等）を許可し、タグチップ・日付表示は選択不可とする（タグチップのクリック動作は維持）。
  - クリック時は論理カーソル起点のみその付箋へ移動し（表示は出さず次の方向キー操作の起点とする）、ホバー（浮き上がり＋下方向ドロップシャドウ）・選択（背景色＋`ring-2`）・カーソル（外周を周回する発光フェード枠）を視覚的に分離する。
  - 1 件以上付箋が選択されている状態ではカード上の添付画像サムネイルのクリック拡大・ホバー拡大を抑止し、選択／解除操作へ伝播させる。
  - 一覧カード内の補助要素（タグボタン・画像リトライボタン・添付画像拡大ボタン・本文リンク）は `tabIndex={-1}` とし、Masonry の視覚順と一致しない `Tab` 巡回から除外する（マウス操作・セマンティクスは維持）。

#### 一括操作 FAB 群・タグ整理バー（`BulkActionBar.tsx`, `TagManageBar.tsx`）

- **一括操作 FAB 群（`BulkActionBar.tsx`）**: 付箋選択時（1 件選択時も含む選択モード中）は右下へ件数バッジ・選択解除（`Esc`）と一括操作 FAB 群（`Tags` 横展開で `Add tag` / `Remove tag` モーダル、`Move` 横展開で `Move to top` / `Move to bottom`、色変更 `h` ポップオーバー、ピン留め `p`、削除 `Delete / Backspace`）をポップアップ表示する。`Move` は `custom` ソートかつ全件表示時のみ表示する。タグ追加／解除の `+` / `-` バッジは背景色連動の袋文字で表現し、横展開サブアクション・色変更ポップオーバーは呼び出しボタンの左横に展開する。非タッチ環境では各ボタン左下に可変幅のキーアサインヒントバッジを表示する。
- **タグ整理バー（`TagManageBar.tsx`）**: タグ整理モード時は画面下部へ `[全選択/全解除]` `[名称変更（1件選択時のみ有効）]` `[削除]` の 3 ボタン構成のフローティングバーを表示し、トグルボタン再押下または `Esc` キーで終了する。

#### トースト通知（`UndoToast.tsx`, `PendingSyncToast.tsx`, `StatusToast.tsx`）

- **下部アクション UI の排他制御**: 単体／一括／タグ削除直後および絞り込み全解除直後の「元に戻す」通知（`UndoToast`、削除 Undo 優先）と、外部ストレージ未同期変更時の保存・破棄操作（`PendingSyncToast`）を画面下部へポップアップ出現・退場アニメーション付きで表示する。優先度は `UndoToast > BulkActionBar > PendingSyncToast` の順で排他表示する。
- **上部ステータス通知（`StatusToast.tsx`）**: 操作完了・警告・エラー通知を画面上側中央へ最大 3 件まで表示し、消滅時は上方向へフェードしながら退場する（警告／エラーは長め表示＋手動閉じ対応、継続的なエラー／警告は通知ベルと連動）。

#### 右下フローティング操作

- **未選択・カーソル非表示時**: モバイルサイドバー閉・通常閲覧中・タグ整理外かつ編集可能時は、丸型の「新規追加」FAB（`SquarePen`＋`n` ヒントバッジ）を `FloatingPresence` で表示する。
- **未選択・グリッドカーソル表示時**: 「新規追加」FAB を非表示とし、右端縦積みのカーソル用 FAB 群（`SingleCardActionFabs`＋`FloatingPresence`）を表示する。構成は通常・閲覧専用共通の「フォーカスビューを開く」（`BookOpen`＋`Enter` 折り返し矢印）、公開 Ready 時の「共有リンクをコピー」（`Share2`＋`s`、未同期時は無効）、および編集可能時の単体向けフル操作（連結先作成 `c`・本文コピー `y, y`・ピン留め／解除 `p`・削除 `Delete / Backspace`・編集 `Pencil`＋`e`）。
- **選択モード時**: `BulkActionBar` の右寄せ FAB 群を表示する。
- **オフセット制御**: 下部トースト表示時の FAB／`BulkActionBar` の上方向オフセットはモバイル幅（`< md`）のみに限定し、PC 幅（`md:` 以上）では `UndoToast` の最大幅（`md:max-w-md`）とあわせて定位置に維持する。

### モーダル群（`src/components/modal/`）

#### 共通操作ルール

- 入力・変更を伴うモーダルは、ヘッダー右上の確定（チェック印アイコン、未保存変更時のみアクティブ、`Cmd/Ctrl + Enter` でも確定可）とキャンセル（`×` / `Esc` / 外側クリック、未保存変更時は `ConfirmDialog` で破棄確認）に統一する。
- 即時反映型モーダル・パネルでは確定ボタンを持たず、`Esc` / `×` / 外側クリックで閉じる。
- モーダル・コンテキストメニュー・モバイル版サイドバードロワー表示中は背後のスクロールを抑止する（内部スクロール領域の操作は維持）。

#### カード作成・編集（`CardWriteModal.tsx`）

- `DialogShell`（`max-w-2xl`）＋`ModalHeader`（左上に `New`／`Edit`、右上に削除／保存／閉じる操作）で構成し、他モーダルと統一する。
- 開いた時点で自動フォーカスされる本文テキストエリア（`CardBodyEditor.tsx` による可視 256 文字プログレスバー型インジケータ、2,048 文字超過時のハードガード切り詰め＆インライン警告バナー、モバイル 16px フォント対応）を備える。
- 本文下の 7 色パレット（`radiogroup` による左右方向キー移動および `Tab` スキップ対応）、横並び入力のタグ（候補の方向キー選択対応）、画像添付（画像未添付時はドロップゾーン全体のクリック／ドロップ／ペースト対応）、横並び検索の `Chain` セクション（候補の方向キー選択対応）、既存カード編集時の作成日時／更新日時表示を備える。

#### 連結フォーカスビュー（`CardChainFocusModal.tsx`）

- **起動**: 単一選択時の FAB・`Enter` キー、閲覧専用時のカードクリック、またはパーマリンク直開きで起動する。
- **レイアウトと遷移**: PC（`lg:` 以上）では中央にフォーカスカード、左に上流、右に下流を 3 カラム展開（カード ID シードによる決定論的 X オフセット・2 行省略・選択／ホバー時の最前面表示と SVG ベジェワイヤー接続、片側 0 件時は対向側の半幅スペーサーで中央寄りを維持）で表示し、狭幅（`< lg`）では中央・上下に垂直バス配線＋縦リストで表示する。上下・左右アイテムクリックおよび方向キー移動＋`Enter` で連続遷移できる。
- **インライン操作バー**: 右下フローティング操作ではなく、メインカード直下に横並び・右寄せの操作バーを配置する（全ボタン同一サイズ、`SingleCardActionFabs` の `layout="inline"`）。モバイル縦 1 列で下流カードがある場合は左端の垂直主幹ワイヤーを切らさず共存させる。先頭に `Related` ボタン（`Waypoints` アイコン、0 件時は `disabled`・バッジなし、1 件以上時は右上アクセントバッジ付き）を配置し、編集可能時は単体操作ボタン群（公開＋共有有効時の共有 `s`・連結先作成 `c`・本文コピー `y, y`・編集 `e`）、閲覧専用時は `Related` ボタン（`r`）および公開＋共有有効時の共有ボタン（`s`）を表示する（連結カードがカーソルアクティブな間は移動用ボタンのみに切り替わる）。
- **関連ボトムシート（`CardRelatedSection.tsx`）**: メイソンリー配置（最大 50 件・`useInfiniteScroll` による段階描画）で表示し、矢印キーによるカーソル移動と `Enter` でのフォーカス遷移に対応する。PC ではヘッダクリック、モバイルではヘッダからの下スワイプ（速度に応じたスライドアウト）、および背景クリック・`Escape` で閉じる（関連カード一覧の本文リンクは `tabIndex={-1}`、フォーカスカード本体内の要素は通常通り `Tab` 対象）。
- **復帰制御**: フォーカスビューから開いた編集・連結カード作成モーダルを閉じた際は、別カード編集への切替を含めて元のフォーカス対象カード ID が存在する限りフォーカスビューへ自動復帰し、削除等で存在しない場合はメイングリッドへ戻る。

#### その他モーダル・起動ローディング

| コンポーネント                                                                                                                                                     | 役割・仕様                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ImageLightboxModal.tsx`                                                                                                                                           | 添付画像の拡大表示。タッチ入力（単指）時は上下左右全方向へ指に追従し、一定距離・速度を超えるとスワイプ方向へ送り出して閉じる                                                                                                                                                                                                                                                                                                                                                                                              |
| `AboutModal.tsx` / `DisclaimerModal.tsx`                                                                                                                           | `About` モーダル（`favicon.svg` ロゴ・アプリ名・権利者表記・配布元 URL・ビルド情報・`AGPL-3.0` ライセンス、右下リンクから `DisclaimerModal` および `THIRD-PARTY-LICENSES.txt` の全画面ビュー起動）。`DisclaimerModal`（日英対応・見出し付きマークアップ）とサードパーティライセンス表示はいずれも `FullScreenTextDialog` で統一表示する（`THIRD-PARTY-LICENSES.txt` はリポジトリ非コミットで、Web ビルドは npm ランタイム依存、Tauri ビルドは npm 分＋Rust クレート分を生成）                                             |
| `ImportConfirmModal.tsx`                                                                                                                                           | `.json.gz` / `.json` インポート時の反映先確認・エラーダイアログ                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `WorkspaceModal.tsx` / `WorkspaceBasicModal.tsx` / `WorkspaceRemoteModal.tsx` / `ByosConfigFields.tsx` / `PublicAuthModal.tsx` / `WorkspaceSwitchConfirmModal.tsx` | ワークスペース管理（一覧・行アクションメニューによる基本／リモート設定・ID コピー・削除確認・全ワークスペース `.json.gz` 一括順次エクスポート）、ローカル新規作成・基本設定（名前・アイコン・日付表示／フォーマット・閲覧専用時標準ソート順）、既存リモート接続・昇格・BYOS 保存先設定、公開モードからの編集認証、未同期変更ありでの切替／設定変更確認                                                                                                                                                                    |
| `DeckModal.tsx`                                                                                                                                                    | デッキの作成・名称変更・条件（キーワード・組み込みフィルタ `Untagged`/`Pinned`/`Chained`/`Image`・他デッキ参照・タグ・カラー）編集・削除。循環参照になる他デッキは選択不可（`disabled`）として保護                                                                                                                                                                                                                                                                                                                        |
| `ShortcutHelpModal.tsx`                                                                                                                                            | `?` キーで開くヘルプモーダル。`DialogShell`＋`ModalHeader`（閉じる `IconButton` 付き）で構成し、グループ見出しをセンタリングして縦積み・各グループ内を 2 カラム配置（狭幅時は 1 カラム）。任意のキー入力でも閉じる                                                                                                                                                                                                                                                                                                        |
| `LoadingStates.tsx` / `StartupTimeoutModal.tsx`                                                                                                                    | 付箋ロード完了（およびパーマリンク解決）まで黒背景・右下に `public/loading.webp`（32×32 アニメーション WebP、整数倍スケール＋`image-rendering: pixelated`）とインライン SVG ピクセル文字 `Now Loading...`（末尾 3 ドットの 500ms 遷移、`prefers-reduced-motion: reduce` 時はドットのみ `...` 固定）を表示する全画面ローディング（`FullscreenLoadingOverlay` / `index.html`）で覆い、完了時はフェードアウトで遷移。規定時間内に初回ロードが完了しない場合は `StartupTimeoutModal` で保存先設定・ローカル続行・再試行を提示 |

### レイヤ階層（`z-index`）定義

| 値       | 用途                                               | 主な該当要素                                                                       |
| -------- | -------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `z-10`   | 通常カード・入力補助要素                           | `CardItem`、各種インライン候補ポップアップ                                         |
| `z-20`   | ヘッダー領域・強調コネクタ                         | `App` ヘッダーラッパー、`CardChainFocusModal` 接続ワイヤー・矢印                   |
| `z-30`   | ホバー時カード・フローティング操作・ドロップダウン | ホバー時 `CardItem`、右下 FAB 群、`BulkActionBar`、ローカルドロップダウン          |
| `z-40`   | 一時オーバーレイ・ドロワー背景・初期ロード         | 初期ロード画面、モバイルサイドバー背景、下部トースト配置枠、関連ボトムシート背景   |
| `z-50`   | 通常モーダル・ドロワー本体・固定バー               | `ModalOverlay` 既定値、モバイルサイドバー、`TagManageBar`、`TopActionBar` メニュー |
| `z-[60]` | 二次モーダル（通常モーダル上に重ねる確認）         | `DisclaimerModal`、`ImportConfirmModal`                                            |
| `z-[70]` | 最前面通知・コンテキストメニュー背景               | `StatusToast`、`ContextMenu` バックドロップ                                        |
| `z-[71]` | コンテキストメニュー本体                           | `ContextMenu` パネル                                                               |

### キーボードショートカット

#### グローバルショートカット

入力欄フォーカス中・IME 変換中・モーダル／メニュー表示中は抑止する。

| キー                     | 操作                                                                     | 有効条件・備考                                                    |
| ------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| 方向キー                 | メイソンリーグリッドの空間カーソル移動                                   | 一覧画面                                                          |
| `Home` / `End`           | 現在セクションの先頭（一番左上）・表示中範囲の一番右下（右側優先）へ移動 | カーソル表示中のみ有効（非表示時はブラウザ標準スクロール）        |
| `Enter`                  | カーソル表示中の付箋をフォーカス表示                                     | インタラクティブ要素上は無効                                      |
| `Space`                  | カーソル表示中の付箋を選択トグル                                         | インタラクティブ要素上および閲覧専用時は無効                      |
| `1`〜`5`                 | 単体 FAB 操作（`1`〜`4`）または一括操作 FAB（`1`〜`5`）を実行            | 非選択カーソル表示時は単体、選択モード時は一括                    |
| `n`                      | 新規付箋作成                                                             | 閲覧専用時は無効                                                  |
| `e`                      | 対象の付箋を編集                                                         | 非選択時のカーソル表示中のみ有効                                  |
| `s`                      | 共有リンクをコピー                                                       | 公開 Ready 時・非選択時のカーソル表示中・未同期変更なし時のみ有効 |
| `Cmd / Ctrl + A`         | 表示中の付箋をすべて選択                                                 | 閲覧専用時は無効                                                  |
| `c`                      | 連結付箋の束ね表示切替                                                   | 常時                                                              |
| `Shift + L`              | 表示レイアウト切替                                                       | 常時                                                              |
| `Shift + T`              | カラーテーマ切替                                                         | 常時                                                              |
| `Cmd / Ctrl + S`         | 未同期変更の保存                                                         | 条件外時はブラウザ保存のみ抑止                                    |
| `Cmd / Ctrl + Shift + D` | 未同期変更の破棄確認                                                     | 条件外時はブラウザ操作のみ抑止                                    |
| `Cmd / Ctrl + Z`         | 削除または絞り込み解除直後の元に戻す                                     | トースト非表示時は無効                                            |
| `/`                      | キーワード検索を開く・フォーカス                                         | 常時                                                              |
| `Shift + B`              | サイドバー開閉                                                           | 常時                                                              |
| `?`                      | ショートカット一覧表示                                                   | 常時                                                              |

#### `Escape` キーの責務分離

1. モーダル／メニュー表示中は最前面を閉じる。
2. 検索入力フォーカス中は入力文字列をクリアして閉じる。
3. 一覧画面ではタグ整理モード → 付箋選択中 → グリッドカーソル表示中を 1 段階ずつ解除し、検索クエリ／絞り込み条件は 1 回で一括解除する。

#### モーダル内確定

- フォーム系モーダルでは `Cmd/Ctrl + Enter` で作成・保存を確定する（`ConfirmDialog` の破壊的操作は対象外）。

---

## ディレクトリ構成と開発運用方針

### ディレクトリ構成

```text
public/
├── loading.webp     # 初期ローディング用 32×32 ピクセルアートアニメーション
└── theme-init.js    # 初期描画時のテーマ適用スクリプト（FOUC 防止・CSP 'self' 対応）
src/
├── byos/            # BYOS設定管理, プラットフォームポリシー (platformPolicy), プロバイダファクトリ, 認証クライアント, OAuth PKCE, GitLab/S3(SigV4) Provider, ローカル→外部移行
├── components/
│   ├── layout/      # サイドバー, ワークスペース選択, 上部アクションバー, パンくずバー, 一括操作バー, タグ整理バー, Undo/通知トースト
│   ├── masonry/     # メイソンリーグリッド, カード, 連結ユニット
│   └── modal/       # 作成・編集, 連結フォーカス, 保存先・外部連携, アプリ情報, 免責, インポート確認, ワークスペース管理/編集, デッキ作成/編集, 一括タグ編集, ショートカット一覧, 起動タイムアウト, ライトボックス, 確認ダイアログ, Tauri 設定競合ブリッジ (TauriSettingsBridge), Tauri フォント設定 (FontSettingsModal / FontPicker)
├── domain/          # 純粋関数群（ファセット, デッキ, DAGチェーン, 関連抽出, 文字数, 画像, Markdown URL検証, エクスポート/インポート, データ整合・正規化, i18n, 日英エラー, ズーム, 表示フォント）
├── hooks/           # ショートカット・論理フォーカス・Tauri 設定同期/メニュー/ズームフック (shortcutDefinitions, useGlobalShortcuts, useModalSubmitShortcut, logicalFocus, useTauriSettingsSync, useTauriMenuActions, useTauriZoom 等)
├── repositories/    # 永続化抽象化 (NoteRepository, LocalNoteRepository, ByosNoteRepository, noteOperations, initialData, demoWorkspaces, demoData)
├── storage/         # 永続化・ランタイム境界 (IndexedDB / Tauri ファイルストア, kvStore, storeFactory, fileExport, fileImport, externalLink, tauriHttp, tauriDisplayFonts, runtime)
├── stores/          # SolidJS アプリケーションストア (notesStore, workspacesStore, filtersStore, localeStore, themeStore, byosSyncStore 等)
├── types/           # TypeScript 型定義
└── App.tsx
src-tauri/           # Tauri 2 デスクトップ基盤 (Rust バックエンド: storage.rs, http.rs, oauth.rs, export.rs, import.rs, menu.rs, fonts.rs, Capabilities, tauri.conf.json)
```

### タスク・バックログ管理方針

- リポジトリ内の Markdown ファイルで変更を管理する。
- **バージョンごとのタスク**: 下記のバージョニング基準に従い `docs/tasks/vX.Y.Z/`（例: `docs/tasks/v1.0.1/`）配下に配置する（`v0` 期のアーカイブは `docs/tasks/v0/`）。バージョン未確定の検討事項は `docs/backlog/` で管理し、対象バージョン決定後に振り分ける。
- **未整理のアイデア・将来検討事項**: `docs/backlog/<topic>.md` にテーマ別で管理する。

#### バージョニング基準（完全静的 SPA 向け読み替え）

本アプリは外部 API を公開するライブラリではなくエンドユーザーが直接利用する静的 SPA であるため、厳密な SemVer の「API 破壊」ではなく、プロダクトおよびデータ互換性への影響を基準として 3 桁（`vX.Y.Z`）を運用する。

| 桁             | 基準                                                                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `MAJOR`（`X`） | バックエンド追加レベルの抜本的なアーキテクチャ変更、アプリ全体の概念・構造の作り直し（スキーマやローカルデータの破壊的変更だけでは上げない） |
| `MINOR`（`Y`） | まとまった新機能の追加、新しい操作体系・モードの導入                                                                                         |
| `PATCH`（`Z`） | バグ修正、既存機能の使い勝手・配置・見た目の調整（直近リリースへの補足・磨き込みを含む）                                                     |
