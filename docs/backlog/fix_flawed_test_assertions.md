# 監査で検出された不備のあるテストの修正

- **想定区分（目安）**: OTHER

## 概要

テスト形骸化監査で検出された「バグや仕様逸脱があってもパスしてしまうテスト」および「期待状態を曖昧にしている E2E 分岐」を修正し、本来の仕様検証が機能する状態にする。

## 現状と課題

- `e2e/readonly-delivery.spec.ts`（178 行目）: `focusDialog.getByRole('button', { name: '編集' }).toBeHidden()` としているが、実アプリのボタン表記は英語（`Edit card` 等）であり存在しないラベルを見ているため、編集導線が表示されていても常にパスしてしまう。
- `src/domain/importData.test.ts`（292〜298 行目）: `parseImportedWorkspaceJson(brokenPrefsJson)` の直後に `expect(parsedBroken.kind).toBe('workspace')` がなく、`if (parsedBroken.kind === 'workspace')` の内部にのみ `expect` があるため、想定外の `kind` が返った場合に検証がすべてスキップされてパスする。
- `e2e/mobile-viewport.spec.ts`（24〜26 行目）: タグ選択後に `if (await closeDrawerBtn.isVisible())` でドロワーを閉じており、タグ選択でドロワーが自動で閉じるか開いたままになるかの期待仕様を検証していない。
- `e2e/byos-mock.spec.ts`（136〜138 行目）: 初回移行完了後に `if (await wsDialog.isVisible())` で閉じており、移行完了時点でワークスペース設定ダイアログが開いているべきか閉じているべきかの期待状態を曖昧にしている。

## 対応方針

- `e2e/readonly-delivery.spec.ts` の 178 行目付近について、リードオンリー時にフォーカスモーダル／単一カード上で実際に非表示となるべき編集操作のロケータ（`Edit card` 等）へ修正し、意図通り抑止を検証できるようにする。
- `src/domain/importData.test.ts` の 293 行目直前に `expect(parsedBroken.kind).toBe('workspace')` を追加する。
- `e2e/mobile-viewport.spec.ts` と `e2e/byos-mock.spec.ts` の `if (await ...isVisible())` 箇所について、本来の UI 仕様を確認した上で期待状態の明示的なアサーション（`toBeVisible()` / `toBeHidden()`）へ置き換える。
- 修正後に `npm test` および該当 E2E テストを実行し、パスすることを確認する。
