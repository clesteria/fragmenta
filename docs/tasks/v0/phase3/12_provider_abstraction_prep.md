# Task 12: データストアプロバイダ抽象化準備

## 目的

将来的な GitHub やその他クラウドストレージへの対応を無理なく実装できるよう、現在の GitLab 依存箇所をプロバイダ境界として整理・抽象化する。

## 要件・仕様

- **プロバイダ設定型・ファクトリの分離**
  - `ByosConfig` をプロバイダ種別で判別可能な構造へ整理し、`App.tsx` や `useWorkspaces.ts` 等にある `new GitLabStorageProvider(...)` の直接生成をファクトリ経由へ集約する。
- **認証方式（OAuth PKCE / PAT 等）の分離**
  - GitLab OAuth PKCE に直結している `App.tsx` の認証フローを切り離し、認証ライフサイクルを独立したインターフェースで扱えるようにする。
- **`RemoteStorageProvider` の競合・同期契約の共通化**
  - GitLab のファイル単位 `lastCommitId` 前提から、GitHub の Git Trees API 等でも破綻しない共通の `commitBatch` / `RemoteConflictError` 契約へ整理する。
- **UI 文言の汎用化**
  - サイドバーや `SettingsModal` に残っている「GitLab」固有の文言・フォーム構成を選択中プロバイダに応じた表示へ切り替え可能にする。

## エッジケース・制約

- 既存の `localStorage` に保存された `ByosConfig` からのマイグレーション互換性を維持し、既存 GitLab 連携ユーザーが再設定不要で利用継続できること。

## 完了条件

- `App.tsx` やフック層から GitLab 固有の具象クラス依存が排除され、既存の GitLab 連携テストおよびビルドがすべてパスすること。
