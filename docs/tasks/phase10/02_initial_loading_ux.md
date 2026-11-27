# Task 02: 初期ロード時の表示ラグ・空表示チラつき緩和 UI

## 目的

ページアクセスから付箋一覧表示までの間に表示される簡素なテキスト（「読み込み中...」）や、リモート連携時の初期同期・ワークスペース確定待ちの間に一瞬表示される空状態（「条件に一致する付箋がありません。」）を解消し、テーマと調和した滑らかなローディング体験を提供する。

## 要件・仕様

- **マウント後のローディング UI（`src/components/layout/LoadingStates.tsx` / `src/App.tsx`）**
  - `App.tsx` の `isLoading` 表示（従来の「読み込み中...」テキスト）を、スピナー＋カード風スケルトン UI（`NotesLoadingSkeleton`）へ置き換える。
  - `App.tsx` 内の `<Suspense>` について、遅延ロード中のモーダル待ちが発生した際に違和感がないよう軽量なフォールバック（`ModalLoadingFallback`）を整備する。
- **リモート連携・ワークスペース読込中の空状態チラつき防止（`src/hooks/useWorkspaces.ts` / `src/components/layout/LoadingStates.tsx`）**
  - `isLoading` に加え、「`isSyncing || isLoadingWorkspaces` かつ表示可能なキャッシュ付箋が 0 件（`notes.length === 0`）」の間も `NotesLoadingSkeleton` を表示する（`shouldShowNotesLoading`）。
  - `useWorkspaces` の `isLoadingWorkspaces` は `mode === 'remote'` 時に初期値 `true` とし、初回描画の隙間を防ぐ。
- **BYOS 連携時のキャッシュ即時表示の維持**
  - IndexedDB スナップショットが存在し `notes.length > 0` である通常起動時は、同期中・ワークスペース再取得中であってもローディング表示を出さず、即座に付箋を表示する。
  - （HTML 段階の `index.html` 初期スピナーは二段階のローディング表示となって煩雑なため配置しない方針とした。）

## 完了条件

- 初期ロードおよびリモート連携の初期ワークスペース取得中に空状態がチラつかず、テーマに沿ったスピナー＋スケルトン表示が機能すること。
- 既存のキャッシュ即時表示に影響を与えず、CSP エラーやコンソール警告が発生しないこと。
- `npm test` および `npm run build` がパスすること。
