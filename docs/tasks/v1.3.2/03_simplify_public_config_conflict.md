# Task 03: 公開設定とローカル設定の競合検知ロジックの簡素化

## 目的

同一オリジン上で過去のローカル `localStorage` データと公開設定が衝突する過渡的ケース向けの競合検知・解決フローを棚卸しし、公開モード初期化処理の複雑さを軽減する。

## 要件・仕様

- **競合検知・解決フローの棚卸し**
  - `src/stores/byosAuthStore.ts` の `detectWorkspacePublicConflict`・`resolvePublicConfigConflict`、`src/stores/workspacesStore.ts` の公開設定解決周辺、および `src/components/modal/PublicConfigConflictModal.tsx` の利用シーンを再評価する。
  - 一般の公開サイト閲覧者および現行構成で維持が必要な最小限の救済と、廃止・簡素化可能な過渡的分岐を切り分ける。
- **簡素化の実装と整合更新**
  - 切り分け結果に基づき、不要な競合検知分岐・状態・モーダル呼び出し（`src/App.tsx` 等）を整理する。
  - 関連する単体テスト・E2E テストおよび `docs/design_spec.md` の記載を実態に合わせて更新する。

## 完了条件

- 公開設定とローカル設定の競合処理が整理され、不要な過渡的分岐が削減されていること。
- 関連する単体テスト・E2E テストが更新されていること。
- `npm test` および `npm run build` がパスすること。
