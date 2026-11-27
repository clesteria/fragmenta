# Task 06: `useNotes` 関連ロジックの単体テスト整備

## 目的

Task 05 で整理・分割した `useNotes` 周辺のロジックのうち、React 状態に依存しない純粋関数部分をテスト対象として切り出し、単体テストを整備する。

## 要件・仕様

- **純粋ロジックの抽出・特定**
  - `src/hooks/useWorkspaces.test.ts` と同様の方針で、楽観的更新・同期結果の反映・一括操作前後の整合処理・タグ／デッキ連動の補助関数を純粋関数として定義する。
- **`src/hooks/useNotes.test.ts`（または分割後モジュールに対応する `*.test.ts`）の追加**
  - `test.environment: 'node'` のまま Vitest で実行できる形で、主要シナリオ（作成・更新・削除・一括編集・同期競合時の状態遷移など）を検証する。

## 完了条件

- `useNotes` 周辺ロジックの単体テストが追加され、すべてのケースがパスすること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
