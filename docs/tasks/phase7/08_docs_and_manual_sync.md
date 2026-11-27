# Task 08: ドキュメント・サンプルマニュアルへの Phase 7 仕様およびデータ分離仕様の反映

## 目的

一般的な「同期 ON/OFF」とは異なり、本アプリが「ローカル保存スペース（`localStorage`）」と「外部データストアスペース（`IndexedDB` + リモート）」の 2 系統でデータを保持する仕様であることを明確に案内し、Phase 7 で追加された S3 互換・WebDAV・データ移行・新環境変数名をマニュアル・ドキュメントへ反映する。

## 要件・仕様

- **保存スペース分離仕様の特記（サンプルマニュアル・`README.adoc`・`docs/design_spec.md`）**
  - 「このブラウザのみ（ローカル保存）」と「外部ストレージ（BYOS）」は保存スペースが分離されており、外部連携を解除（ローカルへ切替）しても直前の外部データが自動でローカルへコピーされるわけではなく、ブラウザ内ローカル領域（未編集時は初期サンプル）が表示されることを明記する。
  - 外部連携中のデータをローカル専用として手元へ切り離したい場合は、「完全バックアップ ZIP / ワークスペース JSON エクスポート → インポート（連携解除してローカルへ復元）」または連携開始時の移行機能を用いる手順を記載する。
- **[sampleData.ts](src/repositories/sampleData.ts)（「設定詳細・連携」ワークスペース）の構成・更新**
  - **プロバイダ別連結カード構成**: GitLab / S3 互換 / WebDAV ごとに連結を分け、各連結を見れば fragmenta 側の設定が完了できる手順にする。
    - S3 互換・WebDAV については外部サービス固有の操作手順（R2.dev の有効化手順等）には踏み込まず、fragmenta 上の設定項目・CORS/IAM 要件・閲覧モード可否として記述する。
    - **GitLab 連携**は推奨データストアプロバイダとして、現在 `README.adoc` に記載している OAuth App 登録手順（Redirect URI・Confidential オフ・`api` スコープ等）と同等の粒度でサンプルマニュアル側へ収録する。
  - **その他 Phase 7 仕様**: 連携開始時のローカルデータ移行、BYOS インポート選択肢、GitLab Private リポジトリ時の閲覧専用通知、プロバイダ別閲覧モード可否を反映する。
  - **カスタムテーマ JSON サンプル**: 200 文字制限内でそのまま貼り付けて試せる最小限の Base16 JSON サンプル付箋を追加する。
- **[README.adoc](README.adoc) および [design_spec.md](docs/design_spec.md) の更新**
  - **環境変数一覧の完全記載**: Task 07 で整理した全環境変数（`VITE_APP_TITLE`, `VITE_STORAGE_*`, `VITE_GITLAB_*`, `VITE_S3_*`, `VITE_WEBDAV_*`）を表へ漏れなく記載する。
  - **GitLab 詳細手順の委譲・簡素化**: 肥大化を防ぐため、`README.adoc` 内の GitLab 連携詳細手順はサンプルマニュアル（「設定詳細・連携」ワークスペース）へ委譲し、概要レベルへ簡素化する。
  - `design_spec.md` へ Phase 7 の機能（S3 互換 SigV4 / R2.dev・CDN 公開 URL、WebDAV `MKCOL`、移行・BYOS インポート、GitLab Private 判定、環境変数整理）を反映する。

## エッジケース・制約

- [sampleData.ts](src/repositories/sampleData.ts) に追加・更新する付箋本文（カスタムテーマ JSON サンプルを含む）はすべて Unicode 文字数 200 文字以内に収めること。
- 既存の `localNoteRepository.test.ts` のサンプルデータ検証テストがすべてパスすること。

## 完了条件

- Task 07 の環境変数整理を踏まえたうえで、サンプルマニュアル・`README.adoc`・`design_spec.md` が整合し、テスト・ビルドがすべてパスすること。
