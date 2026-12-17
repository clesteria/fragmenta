# Task 03: 公開モード制御の一元化と認証後のワークスペース機能解放

## 目的

`src/App.tsx`・`src/stores/workspacesStore.ts`・`src/stores/byosAuthStore.ts`・UI コンポーネントに分散している「公開設定 × `VITE_ENABLE_WORKSPACES` × 公開セッション認証状態 × アクティブワークスペース状態」の判定ロジックを一元化し、未認証閲覧者の `localStorage` 書き込み制限に伴う固定モード専用の特殊分岐を撤廃する。その上で、公開モードかつ `VITE_ENABLE_WORKSPACES=false` の環境において、未認証（ゲストアクセス）時は単一ワークスペース固定を維持しつつ、公開ワークスペースへの認証後（編集モード移行後）はサイドバーのワークスペース切替プルダウンおよびワークスペース管理機能を有効化する。

## 要件・仕様

- **モード解決ロジックの純粋関数化（`src/domain/`）**
  - `src/domain/appMode.ts`（仮称・`solid-js` 非依存）を新設し、以下の入力からアプリ全体の動作モードおよびケイパビリティを一元的に導出する純粋関数を定義する。
    - 入力: `hasPublicConfig`、`workspacesEnabled`（`VITE_ENABLE_WORKSPACES`）、`isPublicWorkspaceAuthenticated`（公開ワークスペースの有効セッション有無）、`activeByosMode`（`'local' | 'remote'`）、`isActiveWorkspaceAuthenticated`、`shareLinkConfigured`（`VITE_ENABLE_SHARE_LINK`）、`isActivePublicWorkspace`（`activeWorkspaceId === publicWorkspaceId`）
    - 出力: `isReadOnly`、`restrictToPublicWorkspace`（単一ワークスペースへ表示・選択を絞り込むか：`!workspacesEnabled && hasPublicConfig && !isPublicWorkspaceAuthenticated`）、`effectiveWorkspacesEnabled`（ワークスペース切替・管理 UI を有効にするか：`workspacesEnabled || isPublicWorkspaceAuthenticated`）、`canShareNote`（共有リンク導線・ショートカットを有効にするか）、`settingsAction`（設定操作時に開くべき先：公開認証／ワークスペース設定／なし）など
  - `src/domain/appMode.test.ts` を作成し、公開×未認証×固定／公開×認証済×固定（公開選択中／他ワークスペース選択中）／通常×公開／ローカルの全組み合わせを単体テストで検証する。
- **上位の公開ワークスペース認証状態の管理**
  - `src/stores/byosAuthStore.ts` において、アクティブワークスペース単位の `authToken()` とは別に、「`publicEnvResolution.config` に対する有効な認証セッション（OAuth トークンおよび S3 再利用資格情報）を保持しているか（`isPublicWorkspaceAuthenticated`）」をワークスペース切替より上位のリアクティブ状態として管理・公開する。
  - ログイン・セッション復元・ログアウト・セッション失効（他ワークスペース選択中に公開設定側がログアウト・セッションクリア・失効した場合を含む）に連動して `isPublicWorkspaceAuthenticated` を更新する。
- **`workspacesStore.ts` の `localStorage` 読み書き共通化と一覧・選択状態の構造整理**
  - `src/stores/workspacesStore.ts` において、`updateSingleWorkspaceInLocalStorage` 等の固定モード専用の `localStorage` 書き込み制限分岐を撤廃し、`localStorage`（`fragmenta_workspaces_v1`）の初期化・保存を通常モードと共通化する。
  - UI 表示用の絞り込み一覧（`restrictToPublicWorkspace === true` 時は `publicWorkspaceId` のみ、かつ `selectWorkspace`・CRUD を抑止）と、画像保護（`getProtectedImageIds`）や未同期チェック等の内部処理が参照する全ワークスペース一覧を明確に分離し、絞り込み中も他ワークスペースの画像等が保護対象から漏れないようにする。
  - `localStorage` 上の永続選択 ID（`storedActiveWorkspaceId`）と外部へ公開する `activeWorkspaceId`・`activeWorkspace` を分離し、後者 2 つをモード判定（`restrictToPublicWorkspace`）を踏まえた同一の導出（`createMemo`）から返すことで、`activeWorkspaceId()` と `activeWorkspace()?.id` の不整合が構造上発生しないようにする。
  - `rawActiveWorkspaceId` の初期化時は `singleWorkspaceMode` であっても `localStorage`（`fragmenta_active_workspace_v1`）から直前の選択中ワークスペース ID を読み込む（未認証中は `restrictToPublicWorkspace` ガードにより公開ワークスペースのみが表示・選択される）。これにより、認証済み状態で他ワークスペースを選択したままリロードした場合も直前の選択が維持される。
  - 未認証公開状態からの手動ログイン成功時は選択状態を公開ワークスペース ID へ揃え、以後は他ワークスペースへ切り替えても固定モードへ戻さず、公開セッションのログアウト／失効による再絞り込み時のみ再び公開ワークスペース ID（および `fragmenta_active_workspace_v1`）へ戻す（認証後に公開ワークスペース自体を削除した状態でログアウト／リロードした場合も、公開ワークスペースが再補完されて単一固定へ復帰できるようにする）。
- **UI・ショートカット・パーマリンクの制御**
  - `src/App.tsx`・`src/components/layout/SidebarWorkspaceSection.tsx`・`src/components/modal/AppModals.tsx` 等の散在したモード判定（`isStartupLoading` での単一ワークスペース固定＋`hasResolvedRemoteMeta` 待機判定を含む）を、モード解決結果（`restrictToPublicWorkspace`、`effectiveWorkspacesEnabled`、`isReadOnly`、`settingsAction`、`canShareNote` 等）の参照へ統一する。
  - 認証後の公開ワークスペースに対する編集・削除制限（特別な保護）は設けない。
  - パーマリンク仕様は `VITE_ENABLE_WORKSPACES=false` 時は引き続き `VITE_PUBLIC_WORKSPACE_ID` のワークスペースのみを対象（`?note=<id>`）とし、`VITE_ENABLE_SHARE_LINK=true` 下で認証後に他ワークスペースへ切り替えている間は `canShareNote` により共有リンクボタン・ショートカット（`s`）・ヘルプ表示等の共有導線を非表示／無効とする。
- **ドキュメント更新**
  - `README.adoc`・`README_ja.adoc`・`docs/design_spec.md` の `VITE_ENABLE_WORKSPACES` 仕様記述を更新する。

## 完了条件

- 公開設定・`VITE_ENABLE_WORKSPACES`・公開セッション認証状態・アクティブワークスペース状態から動作モードを導出する純粋関数と網羅的な単体テストが整備されていること。
- `workspacesStore.ts` から `updateSingleWorkspaceInLocalStorage` 等の固定モード専用の `localStorage` 書き込み制限分岐が撤廃され、絞り込み制御へ整理されていること。
- `VITE_ENABLE_WORKSPACES=false` の公開モードで、未認証時は単一ワークスペース固定、公開ワークスペース認証後は `localStorage` 上の他ワークスペースへの切替・管理モーダル操作が可能になり、他ワークスペース切替中も固定モードへ戻らないこと。また、認証後に他ワークスペースへ切り替えた状態でリロードした場合も直前の選択中ワークスペースが維持されること。
- ログアウト／セッション失効時は再び公開ワークスペース固定へ戻ること（認証後に公開ワークスペースを削除していた場合も復帰すること）。
- 他ワークスペース選択中は共有リンク導線が非表示／無効となること。
- 単体テスト・E2E テスト（Task 01 で追加した `VITE_ENABLE_WORKSPACES=false` ＋公開設定＋ `VITE_ENABLE_SHARE_LINK=true` ビルド用 `webServer` 上での認証解放・切替・共有導線無効化・ログアウト再固定のスモーク E2E を含む）が追加・更新され、`npm test`・`npm run lint`・`npm run build` がパスすること。
