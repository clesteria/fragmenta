# `App.tsx` と `useNotes.ts` の責務分割

## 概要
アプリケーションの中核である `App.tsx` と `useNotes.ts` の肥大化を解消し、状態管理・副作用・モーダル制御の責務を疎結合に整理する。

> [!NOTE]
> 本項目は [solidjs_migration.md](./solidjs_migration.md) の事前整理としても位置づけられるが、現行の React 構成のままでも保守性向上のために単独で実施できる。

## 現状と課題
- `src/App.tsx` が 1,600 行に達しており、レイアウト構成に加えて OAuth コールバック処理・認証トークン解決・複数モーダルの開閉状態・一括操作ハンドラ・同期トリガが集中している。
- `src/hooks/useNotes.ts` が 1,026 行に達しており、付箋 CRUD・ファセット絞り込み・並び替え・タグ／デッキ連動・BYOS 同期制御が単一フック内に混在している。

## 対応方針
- `App.tsx` から認証・OAuth コールバック・トークン管理周りを専用フック（例: `useByosAuth`）へ、モーダル群の描画・状態管理をプレゼンテーション／コンテナ単位へ段階的に切り出す。
- `useNotes.ts` の関心事（フィルタ状態、CRUD・一括操作、BYOS 同期／競合解決）を小さなカスタムフックまたは純粋ヘルパへ分割し、単体テストしやすい構造にする。
- `src/domain/`・`src/repositories/`・`src/byos/`・`src/storage/` の純粋 TypeScript 層への React 依存混入は引き続き禁止とする。
