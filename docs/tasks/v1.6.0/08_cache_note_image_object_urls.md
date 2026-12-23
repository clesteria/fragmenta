# Task 08: 画像 ObjectURL のキャッシュ化による再表示時の点滅解消

## 目的

検索条件変更等でメイソンリーの列配分が変わり、画像付き `Card` が別列へ再マウントされた際、サムネイルが一瞬プレースホルダーへ戻って点滅する現象を解消する。`imageId` 単位で ObjectURL を共有キャッシュし、リソース寿命を `Card` DOM から切り離す。

## 背景・原因

- [MasonryGrid.tsx](../../../src/components/masonry/MasonryGrid.tsx) は列ごとに `<For each={colIds()}>` で描画しているため、所属列が変わった `Card` は元の列でアンマウントされ、移動先の列で再マウントされる。
- [useNoteImage.ts](../../../src/hooks/useNoteImage.ts) は呼び出し元（`CardItem` / `CardWriteModal` / `ImageLightboxModal`）単位で ObjectURL の生成と `URL.revokeObjectURL` を行っているため、再マウントのたびに `objectUrl = null`（プレースホルダー表示）→ 非同期 `loadBlob` → `URL.createObjectURL` がやり直されている。

## 要件・仕様

- **ObjectURL キャッシュの導入（[useNoteImage.ts](../../../src/hooks/useNoteImage.ts) または同ディレクトリ内のキャッシュモジュール）**
  - `imageId` をキーにした参照カウント付き ObjectURL キャッシュを導入する。
  - キャッシュ済みの `imageId` が要求された場合は、`objectUrl` を `null` に戻さず即座に既存 URL を返す（非同期 `loadBlob` 待ちによるプレースホルダー点滅を防ぐ）。
  - 同一 `imageId` への同時リクエスト（進行中 Promise）がある場合は、重複取得を避けて同じ結果を共有する。
- **解放ライフサイクル・整合管理（FIX）**
  - `Card` の列移動によるアンマウント〜再マウントの間で参照カウントが一時的に `0` になっても即 `URL.revokeObjectURL` されないよう、`1000ms` の遅延解放を設ける。LRU 上限は入れない。
  - 遅延解放のタイマーは、再参照された時点でキャンセルする。
  - ワークスペース切替（リポジトリ切替）時にキャッシュをクリアできる API（例: `clearNoteImageCache()`）を設け、切替時に呼び出して参照解放・タイマー破棄・`URL.revokeObjectURL` を行う。
  - `onImageError` または明示的な `retry()` 時は当該 `imageId` のキャッシュエントリを破棄して再取得できるようにする。
- **テスト**
  - キャッシュの参照カウント・即時ヒット・重複リクエスト統合・遅延解放（`1000ms`）および再参照時のキャンセル・`onImageError` / `retry()` 時の破棄と再取得・キャッシュクリア API を検証する単体テストを追加する。

## 完了条件

- 検索条件・`Deck` 切替で画像付き `Card` が列を跨いで移動しても、サムネイルがプレースホルダーへ戻らず点滅しないこと。
- `useNoteImage` を利用する他箇所（`CardWriteModal` / `ImageLightboxModal`）でも既存動作が維持されること。
- 追加した単体テスト、`npm test`、`npm run build`、`npm run lint` がパスすること。
- E2E テストを追加・変更した場合は、対象 spec がパスすること。
