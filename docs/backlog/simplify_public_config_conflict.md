# 公開設定とローカル設定の競合検知ロジックの簡素化検討

- **想定区分（目安）**: MINOR

## 概要

同一オリジン上で過去のローカル `localStorage` データと公開設定が衝突する過渡的ケース向けの競合検知・解決フローを棚卸しし、公開モード初期化処理の複雑さを軽減する。

## 現状と課題

- `src/stores/byosAuthStore.ts` の `detectWorkspacePublicConflict` や `resolvePublicConfigConflict`、`src/stores/workspacesStore.ts` の公開設定解決周辺に、同一オリジン上でローカル運用から公開モードへ切り替えたケースを想定した分岐が存在する。
- 一般の公開サイト閲覧者にとっては発生しない過渡的シナリオ向けの分岐が残ることで、公開モードの初期化・セッション判定の見通しが重くなっている。

## 対応方針

- `detectWorkspacePublicConflict` と関連モーダル（`PublicConfigConflictModal` 等）の実際の利用シーンを再評価し、維持が必要な最小限の救済と廃止可能な分岐を切り分ける。
- 簡素化・廃止する場合は、対象テストおよびドキュメント（`docs/design_spec.md` 等）を併せて更新する。
