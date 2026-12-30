# Tauri 版での S3 `Public read URL` 入力欄の非表示化

- **想定区分（目安）**: PATCH

## 概要

デスクトップ版（Tauri）ではキーなし公開 URL のみのリーダー用途を想定しない仕様とし、S3 設定フォームの `Public read URL` 入力欄を非表示にする。

## 現状と課題

- `src/components/modal/ByosConfigFields.tsx` では、Web 版・Tauri 版を問わず `Public read URL (optional, for R2.dev / CDN)` の入力欄を表示している。
- Tauri 版は Rust 経由 HTTP 通信で CORS 設定に依存せず、かつ個人用のオフライン／認証付き同期を主目的としているため、公開 URL の入力欄は不要で設定項目を煩雑にしている。

## 対応方針

- `src/byos/s3Storage.ts` の公開 URL 読み取り処理自体は Web 版と共通のまま維持し、Web 版の挙動には影響させない。
- `src/components/modal/ByosConfigFields.tsx` で `!isTauriRuntime()` のときのみ `Public read URL` 入力欄を描画する。
- あわせて、Tauri 版でアクセスキー入力欄のプレースホルダ（`Leave empty for public read-only` 等）や関連説明文に不整合がないかも確認・調整する。
