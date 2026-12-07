# Task 02: 付箋 UUID パーマリンク共有と公開 Ready 判定

## 目的

[Task 01](./01_readonly_and_public_delivery_state.md) で確立した公開状態判定を前提に、サイト全体が外部公開可能な状態（公開 Ready）において、付箋の `id`（UUID）とワークスペース識別子を用いたパーマリンクで特定の付箋を共有・直接開けるようにする。

## 要件・仕様

- **公開 Ready 判定**
  - ビルド時の公開 BYOS 設定（`VITE_S3_PUBLIC_URL` / `VITE_GITLAB_PROJECT_ID`）と現在のアクティブ保存先が一致して連携済みであり、かつ S3 の `s3PublicUrl` 指定済みまたは GitLab リポジトリが `visibility === 'public'`（[src/byos/remoteStorage.ts](../../../../src/byos/remoteStorage.ts) 等で確認）である場合のみ公開 Ready と判定する。
  - GitLab の `visibility === 'public'` 確認は、ビルド設定で十分な公開パラメータが設定されている状態の起動時（キャッシュ未取得時）に接続して確認し、結果をセッション中メモリにキャッシュする。
- **URL 規約とディープリンク・画面同期**
  - URL 形式は完全静的 SPA（`base: './'`）向けのクエリパラメータ `?ws=<id>&note=<uuid>`（ワークスペース識別子は不変の `id`）とする。
  - 初回データロード中は背景非透過の全画面ロード画面（スピナー等）で待機し、ロード完了後に [src/byos/oauthPkce.ts](../../../../src/byos/oauthPkce.ts) の URL クリーンアップ処理と共存する形でワークスペース選択および [NoteChainFocusModal.tsx](../../../../src/components/modal/NoteChainFocusModal.tsx)（`mode: 'focus'`）の直開きを実行する。
  - 表示完了のタイミングで `history.replaceState` により URL クエリを除去する。通常操作時の URL 更新やブラウザ標準の履歴挙動（戻る操作）への独自介入は行わない。
- **共有 UI と異常系・未同期データの扱い**
  - 非公開時（公開 Ready でない場合）は共有ボタンを非表示とする。
  - 公開 Ready 時は一覧カードおよび `NoteChainFocusModal` の FAB に共有リンクボタンを配置し、[src/hooks/useGlobalShortcuts.ts](../../../../src/hooks/useGlobalShortcuts.ts) に `s` キーを割り当てる。
  - 未同期の変更（`hasPendingChanges`）を含む付箋については共有ボタンを無効化する。
  - 存在しないワークスペース／付箋 ID が指定された場合はトースト通知を表示し、URL クエリを除去して付箋一覧へフォールバックする。
- **テスト方針**
  - 既存の `e2e/` 基盤（`addInitScript` + `page.route`）を用いて、GitLab `visibility === 'public'` 判定、共有ボタン状態（非公開時非表示・未同期時無効化）、`/?ws=<id>&note=<uuid>` 直開き→`replaceState` クエリ除去、存在しない ID のフォールバック通知、および共有操作（`navigator.clipboard.writeText` スパイ・`s` キー含む）を E2E テストで検証する。

## 完了条件

- 公開 Ready 判定の単体テスト、およびパーマリンクによる直開き・異常系フォールバックのテスト（単体・E2E）がパスすること。
- 関連仕様を [docs/design_spec.md](../../../../docs/design_spec.md)（および必要に応じ `README.adoc`）へ反映すること。
- `npm test` および `npm run build` がパスすること。
