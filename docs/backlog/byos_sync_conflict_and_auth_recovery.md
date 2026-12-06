# 外部連携における同期競合・認証失効・部分失敗時の状態整合

## 概要

ローカル蓄積状態（`hasPendingChanges`）とリモート保存先（GitLab / S3）が非同期に乖離し得る環境において、同期競合・OAuth トークン失効・ネットワーク部分失敗が発生しても、ローカルデータ欠損や操作不能な不整合状態へ陥らないことを保証する。

## 現状と課題

- [src/byos/remoteStorage.ts](../../src/byos/remoteStorage.ts)・[src/byos/s3Storage.ts](../../src/byos/s3Storage.ts)・[src/repositories/byosNoteRepository.ts](../../src/repositories/byosNoteRepository.ts) でリモート競合検出や画像同期を扱っているが、ノート本文と画像アセットの更新タイミングがずれた場合（画像アップロード成功後の JSON 保存失敗など）の状態復旧手順が明文化されていない。
- [src/byos/oauthPkce.ts](../../src/byos/oauthPkce.ts)・[src/byos/authClient.ts](../../src/byos/authClient.ts)・[src/hooks/useByosAuth.ts](../../src/hooks/useByosAuth.ts) において、トークン期限切れ・リフレッシュ失敗・PKCE 状態不一致時に、未同期ローカル変更（`hasPendingChanges`）を保護したまま再認証へ誘導する境界状態の検証が不足している。
- 複数ワークスペースを跨いだ状態でのリモート移行（[src/byos/remoteMigration.ts](../../src/byos/remoteMigration.ts)）やプロバイダ切り替え時に、ローカルスナップショットとアクティブ保存先 ID の対応関係が崩れない保証が十分でない。

## 対応方針

- 同期・認証状態機械（未連携 / 認証済み同期完了 / 未同期変更あり / 競合検知 / 認証失効）の遷移条件と許可操作を整理し、異常系でもローカルスナップショットが失われない不変条件を [src/byos/](../../src/byos/) と [src/repositories/](../../src/repositories/) の単体テストで固定する。
- 画像と JSON の部分失敗時に再同期で収束できる冪等な手順を検証する。
