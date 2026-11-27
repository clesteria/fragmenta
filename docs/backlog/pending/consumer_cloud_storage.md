# コンシューマ向けクラウドストレージ対応（保留）

## 概要

`RemoteStorageProvider` インターフェースを活かし、Google Drive、Dropbox、OneDrive 等のコンシューマ向けクラウドストレージへのアダプタ追加（SPA 完結型 OAuth / PKCE・CORS 対応可否の精査を含む）を検討する案。

## 検討メモ・課題

- GitLab / S3 互換 / WebDAV で主要用途をカバーできているため、具体的な要望が出るまで保留とする。
- 導入を検討する際は、各プロバイダがブラウザからの SPA 完結型 OAuth（PKCE・`client_secret` 不要・CORS 許可）に対応しているかを前提条件として確認する必要がある。
