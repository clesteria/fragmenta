# Task 02: S3 互換連携でリロード直後の Sync now 実行時に初回のみ Failed to fetch が発生する問題の調査・修正

## 目的

S3 互換連携の有効時、ページリロード後に「Sync now」ボタンを押すと初回のみ `Failed to fetch` が発生し、2 回目以降は発生しなくなる事象の原因を特定し、アプリ側で防げる要因を解消する。

## 要件・仕様

- **再現切り分けと原因特定**
  - リロード直後の初期化同期（[notesStore.ts](../../../src/stores/notesStore.ts#L334-L356) の `syncFromRemote(false, { silent: true })`）と、その後の手動 [handleSyncNow()](../../../src/stores/byosSyncStore.ts#L318-L327) における通信状態・ヘッダ差分（`If-None-Match` の有無、`OPTIONS` プリフライト、`304 Not Modified` の CORS ヘッダ、`cache: 'no-store'` の影響、重複リクエスト等）を確認する。
- **修正・緩和対応（[s3Storage.ts](../../../src/byos/s3Storage.ts) / [byosSyncStore.ts](../../../src/stores/byosSyncStore.ts) / [notesStore.ts](../../../src/stores/notesStore.ts)）**
  - 初期化 `syncFromRemote` 進行中の重複実行抑止、条件付きリクエストやキャッシュ指定の見直し、または一時的なネットワークエラー時の適切なリトライ／案内など、特定した原因に応じた修正を実装する。
- **テスト整備**
  - 修正箇所に対応する単体テストを追加する。

## 完了条件

- 原因の切り分け結果が明確になり、アプリ側で対処可能な要因について修正とテストが完了していること。
- `npm test` および `npm run build` がパスすること。
