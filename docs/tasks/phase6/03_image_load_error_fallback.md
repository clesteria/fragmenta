# Task 03: 画像ロード失敗時のフォールバック表示とリトライ

## 目的

オフライン状態、認証トークン失効、リモートファイル欠損、ブラウザ側の予期せぬデコード失敗などで画像読み込みに失敗した際、壊れた `<img>` アイコンのまま放置せず、フォールバック UI と再試行導線を提供する。

## 要件・仕様

- **`useNoteImage` の状態管理拡張**
  - `loadBlob` が `null` を返した場合や例外発生時に確実に `objectUrl` を `null` へリセットする。
  - 読み込み中・読み込み失敗（`loadError` / `img` の `onError`）・再試行（`retry()`）を扱えるように整理する。
- **各画像表示コンポーネントでのフォールバック表示**
  - [NoteCard.tsx](src/components/masonry/NoteCard.tsx)、[NoteImageSection.tsx](src/components/modal/NoteImageSection.tsx)、[ImageLightboxModal.tsx](src/components/modal/ImageLightboxModal.tsx) の `<img>` に `onError` ハンドリングを追加する。
  - 読み込み失敗時はブラウザ標準の破損アイコン代わりにエラープレースホルダーを表示し、クリック等で再読み込み（`retry`）を試行できるようにする。

## エッジケース・制約

- `NoteCard` 上の「再試行」操作で親カード全体のクリック（フォーカスビュー起動）が誤発火しないよう、`e.stopPropagation()` でイベント伝播を抑止すること。
- 閲覧専用モード（`isReadOnly`）でも、一時的な通信エラー時の再試行は可能とすること。
- 通常の読み込み成功時および画像未添付時のレイアウト（高さ `h-32` 等）を崩さないこと。

## 完了条件

- 画像取得・デコード失敗時に壊れた画像アイコンではなくフォールバック UI が表示され、再試行操作によって再ロードできること。
- 既存テストおよびビルドがすべてパスすること。
