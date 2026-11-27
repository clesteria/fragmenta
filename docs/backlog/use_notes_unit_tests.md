# `useNotes` フックのロジック抽出と単体テスト整備

## 概要
`src/hooks/useNotes.ts` 内に含まれる状態遷移・同期・エラー処理ロジックのうち、純粋関数として切り出せる部分を分離し、単体テストを整備する。

## 現状と課題
- `src/hooks/useWorkspaces.ts` には純粋ヘルパ `collectPendingWorkspaceIds` に対する `src/hooks/useWorkspaces.test.ts` が存在する。
- 一方、`src/hooks/useNotes.ts` は 1,026 行と規模が大きいにもかかわらず、対応する単体テストが存在せず、変更時の回帰検証を型チェックと手動確認に依存している。

## 対応方針
- `src/hooks/useNotes.ts` から React 状態に依存しない計算・判定・データ整形ロジック（楽観的更新や同期結果の適用、タグ・デッキ連動の補助処理など）を純粋関数として抽出する。
- `src/hooks/useNotes.test.ts` を追加し、`test.environment: 'node'` のまま Vitest で抽出関数の振る舞いを検証できるようにする。
- コンポーネント描画テストが必要な範囲と切り分け、まずは純粋ロジックのカバレッジを優先する。
