# 肥大化したモーダルコンポーネントの分割

## 概要
行数が肥大化している `SettingsModal.tsx` および `NoteDetailModal.tsx` について、既存の挙動や UI を変えずにサブコンポーネントへ分割し、保守性と可読性を高める。

## 現状と課題
- `src/components/modal/SettingsModal.tsx` が 1,375 行に達しており、保存先設定・プロバイダ別設定（GitLab / S3 / WebDAV）・データ移行・テーマ（Base16）・エクスポート／インポート・About／免責事項タブの UI と状態が 1 ファイルに集中している。
- `src/components/modal/NoteDetailModal.tsx` が 967 行に達しており、編集フォーム・文字数／ペースト制御・画像添付・連結先選択・競合解決 UI が密結合している。

## 対応方針
- `SettingsModal.tsx` をタブ単位または機能セクション単位（プロバイダ設定フォーム、テーマ設定、データ管理、About/免責事項など）の子コンポーネントへ分割する。
- `NoteDetailModal.tsx` について、既存の `NoteImageSection.tsx` や `NoteLinksSection.tsx` と同様に、競合解決バナーや編集ヘッダ／フッタ等を切り出して 1 ファイルあたりの責務を小さく保つ。
- リファクタリング前後で型チェック・単体テスト・本番ビルドに変化がないことを確認する。
