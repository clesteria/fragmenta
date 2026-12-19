# App.tsx の残存オーケストレーション責務の追加分割

## 概要

`v1.3.3` のフック分離後に `src/App.tsx` へ残っている、`masonryListKey`（`listResetKey`）生成・ストア横断の初期化／切替リセット・レイアウト／モーダル間の結線を、さらに細分化・分散させる案。

> [!NOTE]
> `v1.3.3`（`1ff291d`, `71896e4`, `795a6cc`）で `useAppLifecycle`、`useNotePermalink`、`useModalState`、`useWorkspaceOverlayFlows`、`useSelectionAndTagManage`、`useGridFocusAndShortcuts`、`useUiFeedbackState` の 7 フック分離は実施済み。本ファイルは、過去に個別に検討・棄却されていた `app_orchestration_reset_split.md` および `app_selection_and_floating_ui_split.md` のうち、現行実装でも妥当な棄却理由のみを統合したもの。なお、Context によるグローバル状態化の棄却については [app_state_context_migration.md](./app_state_context_migration.md) を参照。

## 棄却理由（実装しない背景）

- **オーケストレーション層としての最小責務**:
  - `masonryListKey`（`MasonryGrid` の `listResetKey`）はワークスペース・ソート・検索・各種フィルタを横断して構築されており、一箇所にまとめる方が依存漏れや過剰リセット（選択操作での先頭リセット等）を防ぎやすい。
  - ワークスペース切替時の複数ストア横断リセットやレイアウト・モーダル間の結線は `App.tsx` 本来の調整責務であり、個別フックへ分散させると更新順序の把握や整合維持が難しくなる。
- **SolidJS における過分割のデメリット**:
  - SolidJS はコンポーネント関数が初回セットアップ時に 1 回しか実行されないため、`App.tsx` 内の配線・ハンドラ定義による再レンダリング性能ペナルティは発生しない。
  - 一方で `props` 分割代入禁止ルールのもとで細分化を進めると、`props.*` の受け渡しが煩雑になりコードの見通しが逆に悪化する。
- **機能追加時の事前分離による予防**:
  - 既存の動作中配線を無理に解体するのではなく、今後の機能追加時に独立した状態・副作用・まとまったロジックを最初から `src/stores/`・`src/hooks/`・`src/domain/` へ分離する方針を [AGENTS.md](../../../AGENTS.md) に定めて肥大化を抑止する。
