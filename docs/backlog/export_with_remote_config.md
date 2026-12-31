# リモート接続情報（非機密）込みのエクスポート／インポート対応

- **想定区分（目安）**: MINOR

## 概要

現行の除外エクスポート（`.json.gz`）を既定として維持しつつ、オプトインで非機密のリモート接続情報（`byosConfig` のうち `s3AccessKeyId` / `s3SecretAccessKey` を除いたもの）を含めてエクスポート／インポートできるようにする。Tauri 版 `settings.json` との粒度・対称性を揃え、別端末への移行・バックアップの利便性を高める。

## 現状と課題

- 現行の `buildWorkspaceJsonExport`（`src/domain/export.ts`）は `toWorkspaceRemoteMeta`（`src/domain/workspaceData.ts`）を使用しており、`byosConfig`・`updatedAt`・`syncFilePath`・`remoteMetaSynced` を一律に除外している。
- `v1.9.3` の Task 03（`docs/tasks/v1.9.3/03_tauri_xdg_config_and_dotfiles.md`）で Tauri 版 `settings.json` が `toWorkspaceRemoteMeta` ＋ 使用中プロバイダの非機密 `byosConfig`（`s3AccessKeyId` / `s3SecretAccessKey` 除外）を保持する構成になる一方、エクスポート機能側には同等の選択肢がない。
- ただしアプリの必須要件ではなく、Web 版を含むデータフォーマット・Export UI・インポート復元フローの拡張を伴うため、`v1.9.3` には含めず別バージョンで検討する。

## 対応方針

- 既定のエクスポートは従来通りリモート接続情報を含めないまま維持し、他者への共有時の意図しない接続先漏えいを防ぐ。
- オプトイン時のみ、`v1.9.3` Task 03 で整備する非機密 `byosConfig` 抽出ヘルパー（`s3AccessKeyId` / `s3SecretAccessKey` および未使用プロバイダ側のフィールドを除外）を再利用してエクスポートデータに含める。
- インポート側の仕様を設計段階で確定する（未認証の `mode: 'remote'` として復元するか、既存同一リモートを指す Workspace との重複・競合をどう扱うか等）。
- 実装時は `docs/design_spec.md` のエクスポート仕様・単体テスト・E2E テストを合わせて更新する。
