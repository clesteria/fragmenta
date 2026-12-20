# Task 02: フォーカスビューから開いた編集・連結作成モーダルの復帰先対応

## 目的

フォーカスビュー（[CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx)）からカードの編集モーダルまたは連結カード作成モーダルを呼び出して閉じた際に、メイングリッドへ戻るのではなく元のフォーカスビューへ復帰できるようにする。排他的な `ModalState` 構造は維持し、`returnFocusNoteId` による開き直し方式で最小限かつ安全な実装とする。

## 要件・仕様

- **`ModalState` の拡張**
  - [AppModals.tsx](../../../src/components/modal/AppModals.tsx) の `ModalState` の `create` / `edit` バリアントに任意プロパティ `returnFocusNoteId?: string` を追加する。
  - `ModalState` 内に戻り先を含めることで、ワークスペース切替・インポート完了・セッション変更時の `setModalState(null)` で戻り先も自動的にクリアされるようにする。
- **フォーカスビューからの遷移と引き継ぎ**
  - [useModalState.ts](../../../src/hooks/useModalState.ts)（および必要な配線がある [App.tsx](../../../src/App.tsx) / [AppModals.tsx](../../../src/components/modal/AppModals.tsx)）で、フォーカスビュー（`mode: 'focus'`）から編集（`onEditNote`）または連結カード作成（`onCreateLinkedNote`）を開いた際に、現在のフォーカス対象カード ID を `returnFocusNoteId` として保持する。
  - 編集モーダル内で関連カード等から別カードの編集へ切り替えた場合（`CardWriteModal` の `onSelectNote`）は、最初に記録した `returnFocusNoteId` をそのまま引き継ぐ。
  - メイングリッド等、フォーカスビュー以外から編集・作成を開いた場合は `returnFocusNoteId` を持たない（閉じた際は従来通りメイングリッドへ戻る）。
- **クローズ時の復帰とフォールバック**
  - [useModalState.ts](../../../src/hooks/useModalState.ts) のクローズ処理（または [App.tsx](../../../src/App.tsx) で `notes()` を参照するハンドラ）において、現在の `modalState` に `returnFocusNoteId` がある場合：
    - 該当 ID のカードが現在の `notes()` に存在する場合は `{ mode: 'focus', noteId: returnFocusNoteId }` へ遷移し、フォーカスビューを開き直す（保存完了・新規作成完了・未変更クローズ・破棄クローズすべて共通）。
    - 該当カードが削除等で存在しない場合は `null` へフォールバックし、メイングリッドへ戻る。
  - `CardChainFocusModal` は一度アンマウントされて再マウントされる（開き直し方式）ため、スクロール位置・`Related Cards` シート開閉状態・フォーカス内カーソル位置の保持は対象外とする。
- **テスト**
  - 単体テスト（[useModalState.test.ts](../../../src/hooks/useModalState.test.ts) 等）で、フォーカスから編集／連結作成へ遷移して閉じた場合の復帰、別カード編集切替時の `returnFocusNoteId` 引き継ぎ、戻り先カード削除時の `null` フォールバック、通常遷移時に `null` へ閉じることを整備する。
  - E2E テスト（[chain-and-focus.spec.ts](../../../e2e/chain-and-focus.spec.ts)）は単体テストで拾えない配線・存在チェック・実操作経路に絞り、以下を更新・追加する。
    - 既存テスト内でフォーカス経由の編集保存後にメイングリッドのカードを再クリックしている箇所を、自動で元のフォーカスビューへ戻る新仕様に合わせて更新する（編集保存時の復帰検証を兼ねる）。
    - 主要な復帰・フォールバック経路を通しで検証するテストを追加する（`Esc`/キャンセルでの復帰、連結カード作成後の復帰、別カード編集切替後に閉じた際の元フォーカス復帰、元カード削除時のメイングリッドへのフォールバック）。

## 完了条件

- フォーカスビューから編集モーダルを開いて保存・キャンセル・`Esc` で閉じた際に、元のカードのフォーカスビューへ戻ること。
- フォーカスビューから連結カード作成モーダルを開いて作成・キャンセル・`Esc` で閉じた際に、元のカードのフォーカスビューへ戻ること。
- フォーカスビューから開いた編集モーダル内で別カード編集へ切り替えた後に閉じても、元の `returnFocusNoteId` が存在する限りそのフォーカスビューへ戻ること。
- 元のフォーカス対象カードが削除された場合はエラーにならずメイングリッドへ戻ること。
- メイングリッド等から開いた編集・作成モーダルを閉じた場合は従来通りメイングリッドへ戻ること。
- 単体テストおよび `e2e/chain-and-focus.spec.ts` の追加・更新テストがパスし、`npm test`、`npm run build`、`npm run lint` がパスすること。
