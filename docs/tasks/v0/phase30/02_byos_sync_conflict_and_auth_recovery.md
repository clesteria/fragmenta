# Task 02: BYOS 同期競合・認証失効・部分失敗時の状態整合

## 目的

ローカル蓄積状態（`hasPendingChanges`）とリモート保存先（GitLab / S3）が非同期に乖離し得る環境において、画像・JSON の部分失敗、同期競合、OAuth トークン失効、プロバイダ切替が発生しても、ローカルデータ欠損や操作不能な不整合状態に陥らないことを保証する。

## 要件・仕様

- **同期・認証状態機械と不変条件の整理**
  - [src/byos/](../../../../src/byos/) および [src/repositories/byosNoteRepository.ts](../../../../src/repositories/byosNoteRepository.ts) における状態遷移（未連携 / 認証済み同期完了 / 未同期変更あり / 競合検知 / 認証失効）の遷移条件と許可操作を整理する。
- **画像アップロードと JSON 保存の部分失敗時の収束**
  - 画像アップロード成功後に JSON 保存が失敗した場合：再試行する経路ではアップロード済み画像をロールバック削除せず冪等再送で収束させ、中断・破棄時はロールバック削除を行う。
  - 同期競合（409 / 412 等）で保留となった場合：競合解消待ちの間は画像を即削除せず、「ローカル優先」選択時に再送信、「リモート優先」または破棄確定時に不要画像を削除する。
  - JSON 保存後に画像同期が一部失敗した場合：`hasPendingChanges` を残して再試行可能な状態を維持し、ユーザーへ警告表示を行う。
- **リモート優先解消時の未同期画像 Blob の扱い**
  - [SyncConflictBanner.tsx](../../../../src/components/layout/SyncConflictBanner.tsx) 等で「リモート優先」を選択した際、ローカル側のみに存在する未同期画像 Blob（リモート側 JSON に参照されていない画像）はリモートへアップロードせず、保護対象から外して破棄（削除）する。
- **OAuth トークン失効・PKCE 失敗時のローカル変更保護**
  - [src/byos/oauthPkce.ts](../../../../src/byos/oauthPkce.ts)・[src/byos/authClient.ts](../../../../src/byos/authClient.ts)・[src/hooks/useByosAuth.ts](../../../../src/hooks/useByosAuth.ts) において、未同期変更（`hasPendingChanges`）がある状態で 401 やトークンリフレッシュ失敗が発生した場合、ローカルスナップショットと `hasPendingChanges` を消去せず保持したまま再認証を促す状態遷移に固定する。
  - PKCE コールバックで `state` 不一致やトークン交換失敗が発生した場合はエラー表示に留め、既存のローカルデータ・設定を上書きしない。
- **プロバイダ切替・リモート移行時の境界保護**
  - [src/byos/remoteMigration.ts](../../../../src/byos/remoteMigration.ts) や設定画面での保存先・プロバイダ切替時に未同期変更や別保存先との衝突がある場合、Phase 29 で導入した公開設定衝突ダイアログ（ZIP エクスポート退避付きダイアログ）と同等の退避・確認動線を経由させる。
- **単体テスト・設計書同期**
  - 異常系・境界状態（部分失敗・再試行・競合解消・トークン失効・PKCE エラー・保存先切替）の単体テストを整備し、[docs/design_spec.md](../../../../docs/design_spec.md) へ反映する。

## 完了条件

- 画像・JSON の部分失敗、同期競合、認証失効、保存先切替のいずれの異常系でも `hasPendingChanges` とローカルスナップショットが意図せず失われないこと。
- 上記状態遷移および冪等再同期手順の単体テストがパスすること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
