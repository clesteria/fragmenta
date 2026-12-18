# Task 01: 監査で検出された不備のあるテストの修正

## 目的

テスト形骸化監査で検出された「バグや仕様逸脱があってもパスしてしまうテスト」および「期待状態を曖昧にしている E2E 分岐」を修正し、本来の仕様検証が機能する状態にする。

## 要件・仕様

- **`e2e/readonly-delivery.spec.ts` のロケータ修正**
  - 178 行目付近の `focusDialog.getByRole('button', { name: '編集' }).toBeHidden()` は実アプリの英語ラベル（`Edit card` 等）と一致せず常にパスしてしまうため、リードオンリー時にフォーカスモーダル上で実際に非表示となるべき編集操作のロケータへ修正する。
- **`src/domain/importData.test.ts` の前提アサーション追加**
  - 292〜298 行目の `parseImportedWorkspaceJson(brokenPrefsJson)` 検証において、`if (parsedBroken.kind === 'workspace')` の直前に `expect(parsedBroken.kind).toBe('workspace')` を追加し、想定外の `kind` が返った場合に検証がスキップされないようにする。
- **E2E 条件分岐の明確化（`e2e/mobile-viewport.spec.ts` / `e2e/byos-mock.spec.ts`）**
  - `e2e/mobile-viewport.spec.ts`（24〜26 行目）のタグ選択後ドロワー開閉、および `e2e/byos-mock.spec.ts`（136〜138 行目）の移行完了後ワークスペース設定ダイアログ開閉について、本来の UI 仕様を確認した上で `if (await ...isVisible())` による曖昧な分岐を明示的な `toBeVisible()` / `toBeHidden()` アサーションへ置き換える。

## 完了条件

- 上記 4 箇所のテスト不備が修正され、意図した仕様違反時にテストが失敗する状態になっていること。
- `npm test`、該当 E2E テスト、および `npm run build` がパスすること。
