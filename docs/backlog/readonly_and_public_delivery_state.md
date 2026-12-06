# 公開配信・リードオンリー状態における操作境界と表示仕様の統一

## 概要

認証済みの編集可能状態と、未認証の公開閲覧専用状態（`VITE_STORAGE_MODE=remote` かつ `s3PublicUrl` または公開 GitLab リポジトリからの読み取り）の境界において、編集系操作の抑止と閲覧用表示設定（日付表示・デフォルトソート順）が一貫した状態として振る舞うようにする。

> [!NOTE]
> 公開状態における個別付箋への URL 直接遷移については、本項目の仕様を前提とする [note_permalink_sharing.md](./note_permalink_sharing.md) を参照。

## 現状と課題

- [src/domain/noteDate.ts](../../src/domain/noteDate.ts) の `resolveWorkspaceDisplayPreferences` や `VITE_SHOW_NOTE_DATE`・`VITE_NOTE_DATE_FORMAT`・`VITE_READONLY_SORT_BY` による表示制御と、編集操作抑止の判定が各モーダルやバー・ショートカット（[src/hooks/useGlobalShortcuts.ts](../../src/hooks/useGlobalShortcuts.ts) 等）にまたがっており、リードオンリー状態で実行可能な操作と抑止すべき操作の境界が網羅的に検証されていない。
- 公開配信先へアクセスした状態でローカルストレージに別の接続設定や未同期データが残っている場合、どの保存先・権限状態で動作しているかが UI 状態と一致しない懸念がある。

## 対応方針

- リードオンリー状態における各 UI 操作（作成・編集・削除・一括操作・並び替え・インポート・設定変更・キーボードショートカット）の可否マトリクスを定義し、ドメイン／UI 双方で一貫して抑止・非表示化されていることを確認する。
- 公開閲覧状態での表示設定（ワークスペース個別設定と `VITE_*` 既定値のフォールバック）と権限境界が正しく機能することを検証する。
