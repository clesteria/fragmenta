# Task 06: SolidJS 関連 ESLint Warning の解消

## 目的

`eslint-plugin-solid` 導入に伴い残存している 92 件の Warning（`solid/reactivity` 68 件・`solid/no-react-specific-props` 24 件）をすべて解消し、今後の開発でリアクティビティ切れや規約違反を即座に検知できる 0 errors / 0 warnings の状態を確立する。

## 要件・仕様

- **1. `solid/no-react-specific-props`（24 件）の解消**
  - コンポーネント Props における `className` 参照・JSX 属性の残存箇所を `class` へ統一する（受け渡し側の呼び出し元を含む）。
- **2. `solid/reactivity`（68 件）の精査と解消**
  - **意図的な初期値取得**: `createSignal` の初期値や初回スナップショット取得のように、後続の `createEffect` で更新追従している箇所は `untrack(() => ...)` で非追跡であることを明示する。
  - **ネイティブ要素イベント・ハンドラのラップ**: [ModalOverlay.tsx](../../../../src/components/ui/ModalOverlay.tsx) などの `onTouchStart={props.onTouchStart}` 形式は `(e) => props.onTouchStart?.(e)` のようにラップし、props 更新に追従させる。
  - **非同期コールバック・コンポーネント内計算**: `async` ハンドラ内のリアクティブ読み取りや、`WorkspaceEditModal.tsx`・`DeckModal.tsx`・`NoteWriteModal.tsx` 等で `createMemo` / 関数呼び出し / `untrack` へ整理すべき箇所を是正する。
  - 原則として `eslint-disable` コメントによる抑止は使わず、SolidJS の正しいリアクティブ記述で解消する。
- **3. 検証・品質維持**
  - 既存の振る舞い（3 ブラウザ E2E テスト・ストア／ドメイン単体テスト）を壊さないこと。

## 完了条件

- `npm run lint` が 0 errors / 0 warnings でパスすること。
- `npm run format:check`、`npm test`、`npm run build`、および `npm run test:e2e` がパスすること。
