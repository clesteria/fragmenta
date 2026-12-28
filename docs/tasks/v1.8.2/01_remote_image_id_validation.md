# Task 01: リモート `notes.json` 読込時の `image_id` 形式検証の統一

## 目的

外部ストレージ（GitLab / S3 互換）から `notes.json` を読み込む際にも、ローカルインポートと同等の `image_id` 形式検証を適用し、想定外のキー参照やパストラバーサル試みを Fail-Close で遮断する。

## 要件・仕様

- **共通バリデーション関数の公開**
  - `src/domain/importData.ts` の `validateSafeImageId` を `src/domain/image.ts` へ切り出し、`src/domain/index.ts` から公開する（UI 非依存の純粋 TS 層を維持）。
  - 形式ルール: トリム後が空・前後空白を含む・先頭 `.`・`..` を含む・`/^[a-zA-Z0-9._-]+$/` に一致しない場合は `createLocalizedError` で日英対応エラーを送出する。
- **リモート読込経路の Fail-Close 統一**
  - `src/domain/workspaceData.ts` の `parseWorkspaceDataJson` および `parseExportedNotesJson`（ひいては `src/byos/remoteStorage.ts` の `buildRemotePullResult` および `src/byos/remoteConnect.ts` の `checkRemoteWorkspaceById`）で、`typeof item.image_id === 'string' && item.image_id.length > 0` の要素に対して `validateSafeImageId` を呼び出し、不正な `image_id` はエラーで拒否する。
  - `null`・`undefined`・`""` は誤拒否しない。
- **ローカルキャッシュ救済時の補助防御**
  - `src/domain/noteIntegrity.ts` の `rescueStoredNotes` では、破損したローカルキャッシュによる起動不能を防ぐため、不正な `image_id` をエラーで止めず無効な `image_id` のみ除去する。
  - 除去した場合は `repaired = true` とし、`getLocalizedText` で日英対応の警告メッセージを `warnings` へ追加する。
- **パス生成時の最終防衛線**
  - `src/domain/image.ts` の `buildImageFilePath` 自体でも `validateSafeImageId` を呼び出し、`src/repositories/byosNoteRepository.ts` および `src/byos/remoteMigration.ts` からの不正な `image_id` によるパス生成を確実に遮断する。
- **単体テスト整備**
  - `src/domain/image.test.ts`, `src/domain/importData.test.ts`, `src/domain/workspaceData.test.ts`, `src/domain/noteIntegrity.test.ts`, `src/byos/remoteStorage.test.ts`, `src/byos/remoteConnect.test.ts` に正常系・異常系（`..`・`/`・`\`・先頭 `.`・制御文字等）のテストを追加する。

## 完了条件

- ローカルインポート・リモート読込・ID 指定接続・`buildImageFilePath` のすべてで不正な `image_id` が Fail-Close で拒否されること。
- `rescueStoredNotes` で不正な `image_id` が除去され、`repaired = true` と警告メッセージが返ること。
- `npm test` および `npm run build` がパスすること。
- `src/byos/` 等の結合面を変更するため、`npm run build` 後に `npx playwright test --project=blink`（対象範囲が明確な場合は該当 spec）がパスすること。
