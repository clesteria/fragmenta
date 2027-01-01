# CardWriteModal 内の到達不能な競合 UI と旧 commit 競合契約の削除

- **想定区分（目安）**: PATCH

## 概要

オフラインファースト／ローカルバッファリング方式への移行後に到達不能となっている `CardWriteModal` 内の競合バナー（`ConflictBanner`）と、それに伴う未使用の `commit*` 引数・分岐を削除する。競合検出と解決は `pushPendingChanges()`（`byosPushSync.ts`）と `Notifications` ベル（`sync-conflict`）側に一本化する。

## 現状と課題

- **到達不能な UI**: `src/components/ui/ConflictBanner.tsx` の利用箇所は `src/components/modal/CardWriteBanners.tsx` のみ。`src/components/modal/CardWriteModal.tsx` は `conflictState` シグナルと `result.status === 'conflict'` の分岐を持つが、現行の保存経路では一度も入らない。
- **未使用の引数・オプション**: `src/repositories/byosNoteRepository.ts` の以下 4 メソッドは `_baseRevision` と `_options`（`forceOverwrite`）を受け取るだけで未使用のまま `applyLocalMutation` を呼ぶだけになっており、必ずローカル確定（`status: 'committed'`）を返す。
  - `commitCreateNote`
  - `commitCreateLinkedNote`
  - `commitUpdateNote`
  - `commitDeleteNote`
- **不要な配線**: `src/repositories/noteRepository.ts`・`src/stores/notesStore.ts`・`src/components/modal/CardWriteModal.tsx`・`src/App.tsx` にわたって、上記の未使用 `baseRevision` / `forceOverwrite` と `CardWriteModal` 向けの `onAcceptRemoteConflict` の受け渡しが残っている。
- ※ `TransactionResult`（`status: 'committed' | 'conflict'`）と `acceptRemoteConflict` 自体は `pushPendingChanges()` / `src/stores/byosSyncStore.ts` で現役のため維持する。

## 対応方針

- **UI 側の削除**:
  - `src/components/ui/ConflictBanner.tsx` を削除する。
  - `src/components/modal/CardWriteBanners.tsx` から `ConflictBanner` と関連 props（`hasConflict` / `onAcceptRemoteConflict` / `onForceOverwriteConflict`）を削除する。
  - `src/components/modal/CardWriteModal.tsx` から `conflictState`・`baseRevision`・`result.status === 'conflict'` 分岐・`onAcceptRemoteConflict` を削除し、`src/App.tsx` の配線を整理する。
- **リポジトリ／ストア層の契約整理**:
  - `src/repositories/noteRepository.ts`・`src/repositories/byosNoteRepository.ts`・`src/stores/notesStore.ts` の `commitCreateNote` / `commitCreateLinkedNote` / `commitUpdateNote` / `commitDeleteNote` から未使用の `baseRevision` / `options?: { forceOverwrite?: boolean }` を削り、ローカル保存を返す責務と一致させる（戻り値型は `Extract<TransactionResult, { status: 'committed' }>` 等への縮小も検討）。
  - `pushPendingChanges()` の `TransactionResult` と `acceptRemoteConflict`（`byosSyncStore.ts` 経由）は維持する。
- **単体テストの整理**:
  - 廃止する `CardWriteModal` 内の競合分岐や未使用引数に依存するテストを更新・削除する。
