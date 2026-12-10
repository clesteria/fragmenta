# App.tsx の責務分割と保守性改善

## 概要

単一ファイルとして約 1,576 行となっている `src/App.tsx` を、追加の責務分割タスクとしてレイアウト・ハンドラ群ごとに分割し直す案。

> [!NOTE]
> 初期バンドル削減の関連項目として [04_initial_bundle_lazy_loading.md](../../tasks/v0/phase31/04_initial_bundle_lazy_loading.md) も参照。

## 棄却理由（実装しない背景）

- **主要な責務分離は完了済み**: Phase 23 までに設定・Repository・同期・データ転送・モーダルコンテナ（`AppModals`）や `src/stores/` への分離が進んでおり、主要モーダルや `jszip`・`sampleData`・`remoteMigration` の遅延ロードも実装済みで性能・バンドル上の実害がない。
- **SolidJS における過分割のデメリット**: SolidJS はコンポーネント関数が初回セットアップ時に 1 回しか実行されないため、`App.tsx` 内のハンドラ定義による再レンダリング性能ペナルティが発生しない。一方で `props` 分割代入禁止ルールのもとで細分化すると `props.*` の受け渡しが煩雑になり、見通しが逆に悪化する（[app_orchestration_reset_split.md](./app_orchestration_reset_split.md)、[app_selection_and_floating_ui_split.md](./app_selection_and_floating_ui_split.md)、[app_state_context_migration.md](./app_state_context_migration.md) と同趣旨）。
- **機能追加時の事前分離による予防**: 既存の動作中配線を無理に解体するのではなく、今後の機能追加時に独立した状態・副作用・まとまったロジックを最初から `src/stores/`・`src/hooks/`・`src/domain/` へ分離する方針を [AGENTS.md](../../../AGENTS.md) に明記して肥大化を抑止する。
