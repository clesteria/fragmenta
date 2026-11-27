# Task 03: Linter 警告（warning）の対応判断と解消

## 目的

Task 02 の ESLint 導入時に検出された警告（warning）について、対応の要否を精査・判断し、対応しておくのが無難なものについて既存の挙動を変えずに解消する。

## 要件・仕様

- **Task 02 で残存した警告の精査と対応判断**
  - `src/hooks/useWorkspaces.ts`: `react-hooks/exhaustive-deps`（`useCallback` 依存配列の不要な `imageStore` 依存）について、不要依存であるかを確認し除去する。
  - `src/components/layout/LoadingStates.tsx`: `react-refresh/only-export-components`（`shouldShowNotesLoading` の export）について、純粋ヘルパーの別ファイル分離または抑制の妥当性を判断して対応する。
  - `src/components/workspaceIcons.tsx`: `react-refresh/only-export-components`（`WORKSPACE_ICONS`, `getWorkspaceIconComponent` の export）について、定数・ヘルパーの別ファイル分離または抑制の妥当性を判断して対応する。
- **既存仕様・テストの維持**
  - 機能・UI・テスト内容を変更しない（ファイル移動を行う場合は import 元・テストの参照先を漏れなく追従する）。

## 完了条件

- 対象とした各警告への対応判断と実装が完了し、`npm run lint` の警告が解消（または妥当な理由のもと整理）されていること。
- `npm run format:check`、`npm run lint`、`npm test`、および `npm run build` がパスすること。
