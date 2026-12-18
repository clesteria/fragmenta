# Task 03: 公開設定とローカル設定の競合検知ロジックの簡素化

## 目的

同一オリジン上で過去のローカル `localStorage` データと公開設定が衝突する過渡的ケース向けの競合検知・解決フローを完全廃止し、公開モード初期化処理および `App.tsx` / ストア間の分岐を簡素化する（当該過渡的ケースへの対処はマニュアル・運用案内等で吸収する）。

## 要件・仕様

- **競合検知・解決モーダルの完全廃止**
  - `src/stores/byosAuthStore.ts` から `detectWorkspacePublicConflict`・`resolvePublicConfigConflict`・`publicConfigConflict` 状態を削除する。
  - `src/components/modal/PublicConfigConflictModal.tsx` および `src/App.tsx` 上の競合時ブロック条件・モーダル呼び出しを削除する。
  - `src/stores/workspacesStore.ts` 周辺に残る公開設定競合前提の分岐を整理する。
- **テスト・ドキュメント更新**
  - 関連する単体テスト・E2E テストを更新・整理する。
  - `docs/design_spec.md` の公開モード説明を更新し、同一オリジンで旧ローカル設定と公開設定が混在する過渡的ケースについてはマニュアル／ドキュメント側の案内で吸収する。

## 完了条件

- `detectWorkspacePublicConflict` および `PublicConfigConflictModal` 関連のコード・分岐が完全に廃止されていること。
- 関連する単体テスト・E2E テストおよび `docs/design_spec.md` が更新されていること。
- `npm test` および `npm run build` がパスすること。
