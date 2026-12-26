# Task 05: Card 本文エディタの IME 入力破壊修正

## 目的

Card 新規・編集モーダルの本文 `<textarea>` において、日本語ローマ字入力などの IME 変換中に毎打鍵で `textarea.value` が更新前の値へ巻き戻され、変換が壊れる不具合（例: 「てすと」が「ｔえｓうｔお」になる）を解消する。あわせて `MAX_NOTE_RAW_LENGTH` 超過時のハードガード切り詰め同期を、IME 入力を妨げない構成へ修正する。

## 原因

- `v1.4.0`（`955fc1b`）で [CardBodyEditor.tsx](../../../src/components/modal/CardBodyEditor.tsx) の `onInput` 内に `if (e.currentTarget.value !== props.content) { e.currentTarget.value = props.content }` が追加された。
- `v1.7.2`（`66d14bf`）の SolidJS 2.0 移行により、`props.onContentChange(...)`（`setContent`）の反映が同期的でなくなった結果、直後の `props.content` が常に更新前の値を返すようになった。
- これにより全打鍵で `e.currentTarget.value` が強制上書きされ、ブラウザの IME composition が 1 打鍵ごとに破棄・確定される状態になっている。

## 要件・仕様

- **更新前 `props.content` との比較廃止（[CardBodyEditor.tsx](../../../src/components/modal/CardBodyEditor.tsx) / [CardWriteModal.tsx](../../../src/components/modal/CardWriteModal.tsx)）**
  - `CardBodyEditor.tsx` の `onInput` における `if (e.currentTarget.value !== props.content) { e.currentTarget.value = props.content }` を削除する。
  - 通常の入力時の `textarea.value` 反映は SolidJS のリアクティブ更新（`value={props.content}`）に任せる。
- **状態・切り詰めロジックと DOM 同期の責務分離**
  - `CardWriteModal.tsx` の `handleContentChange` を `handleContentChange(value: string, isComposing?: boolean): string` に変更し、実際に `setContent(...)` へ渡した文字列を返す（`CardBodyEditorProps['onContentChange']` のシグネチャも合わせる）。
    - `isComposing === true` のときは `sliceNoteChars` による切り詰めをスキップし、`value` をそのまま `setContent(value)` して返す（`pasteTruncatedNotice` はここでは立てない。変換中にそのまま保存操作が走っても既存の保存時バリデーションで弾かれる）。
    - `isComposing` が `false` / 省略のときは現行通り `sliceNoteChars(value, MAX_NOTE_RAW_LENGTH)` を算出し、`setContent(sliced)` と `pasteTruncatedNotice` の更新を行い、`sliced` を返す。
  - `CardBodyEditor.tsx` 側で DOM イベントと `textarea.value` 同期を担当する。
    - `onInput`: `const applied = props.onContentChange(e.currentTarget.value, e.isComposing)` を呼び、`!e.isComposing && applied !== e.currentTarget.value` のときだけ `e.currentTarget.value = applied` を実行する。
    - `onCompositionEnd`: `const applied = props.onContentChange(e.currentTarget.value, false)` を呼び、`applied !== e.currentTarget.value` のときだけ `e.currentTarget.value = applied` を実行する。
- **他入力欄の確認**
  - `src/` 配下に同種の `currentTarget.value =`（ファイル選択 `<input>` の `''` クリア以外）がないことは調査済みだが、実装時に念のため変更対象が `CardBodyEditor.tsx` / `CardWriteModal.tsx` に閉じていることを確認する。
- **回帰テストの追加（[e2e/note-crud.spec.ts](../../../e2e/note-crud.spec.ts)）**
  - Chromium CDP（`Input.imeSetComposition` / `Input.insertText`）を用い、Card 本文 `<textarea>` で IME 変換中の未確定文字列が保持され、確定後に期待する文字列（例: 「てすと」）となることを検証する E2E テストを追加する（`test.skip(browserName !== 'chromium', ...)` で `blink` 限定とし、`webkit` / `gecko` ではスキップする）。
  - 既存の `MAX_NOTE_RAW_LENGTH`（2,048 文字）超過時のハードガード切り詰め・警告バナー表示・追加入力抑止テストが維持されていることを確認する。

## 完了条件

- Card 新規・編集モーダル本文で IME 入力（`compositionstart` / `input` / `compositionend`）を行っても、毎打鍵で `textarea.value` が巻き戻されず、変換・確定が正常に行われること。
- `MAX_NOTE_RAW_LENGTH` 超過時の切り詰めおよび通知表示が従来通り動作すること。
- 追加した回帰テストがパスすること。
- `npm test`、`npm run build`、`npm run lint` がパスすること。
- 対象範囲の `npx playwright test --project=blink` がパスすること。
