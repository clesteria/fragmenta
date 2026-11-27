# Task 03: 肥大化したモーダルコンポーネントの分割

## 目的

行数が肥大化している `SettingsModal.tsx` および `NoteDetailModal.tsx` について、既存の挙動や UI を変えずにサブコンポーネントへ分割し、保守性と可読性を高める。

## 要件・仕様

- **`SettingsModal.tsx`（1,375 行）のタブ・セクション分割**
  - 保存先・プロバイダ別設定フォーム（GitLab / S3 互換 / WebDAV）、データ移行、テーマ（Base16）設定、エクスポート／インポート、About／免責事項タブをそれぞれ独立したサブコンポーネントへ切り出す。
- **`NoteDetailModal.tsx`（967 行）のセクション分割**
  - 既存の `NoteImageSection.tsx` や `NoteLinksSection.tsx` と同様の方針で、競合解決バナー・タグ編集エリア・文字数／ペースト制御を含む本文エディタ等を責務ごとに切り出す。
- **既存仕様の維持**
  - UI 文言（日本語統一）・アクセシビリティ属性・CSS クラス・モーダル開閉や未保存確認の挙動を変更しない。

## 完了条件

- `SettingsModal.tsx` および `NoteDetailModal.tsx` が機能・タブ単位で分割され、1 ファイルあたりの責務が整理されていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
