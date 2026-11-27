# Task 04: `App.tsx` と `useNotes.ts` の責務分割

## 目的

アプリケーションの中核である `App.tsx` と `useNotes.ts` の肥大化を解消し、状態管理・副作用・モーダル制御の責務を疎結合に整理する。

## 要件・仕様

- **`App.tsx`（1,600 行）の整理**
  - OAuth コールバック処理・認証セッション解決・認証エラー管理を専用フック（例: `useByosAuth`）へ切り出す。
  - 各モーダルの開閉状態やハンドラ群、ヘッダ／サイドバー／メイン領域への props 受け渡しを整理し、`App.tsx` の見通しを改善する。
- **`useNotes.ts`（1,026 行）の責務分割**
  - フィルタ／ファセット状態、付箋 CRUD・一括操作、BYOS 同期／競合解決の関心事を小さなフックまたは補助モジュールへ分割する。
- **アーキテクチャ制約の維持**
  - `src/domain/`・`src/repositories/`・`src/byos/`・`src/storage/` に React 依存を持ち込まない。

## 完了条件

- `App.tsx` および `useNotes.ts` の責務が分割され、認証・同期・UI 制御が独立して読み解ける構成になっていること。
- 純粋 TypeScript 層への React 依存混入がないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
