# 例示プレースホルダへの `e.g., ` プレフィクス統一

- **想定区分（目安）**: PATCH

## 概要

BYOS 設定フォーム等の入力欄において、プレースホルダがデフォルト値と誤認されないよう、例示を示すプレースホルダへ `e.g., ` プレフィクスを統一する。

## 現状と課題

- `src/components/modal/ByosConfigFields.tsx` の例示プレースホルダ（`my-fragmenta-bucket`、`username/my-notes`、`https://gitlab.com`、`https://<account>.r2.cloudflarestorage.com`、`auto / ap-northeast-1`、`https://pub-xxxx.r2.dev` 等）にプレフィクスがなく、未入力でも既定値として扱われると誤認するケースがある。

## 対応方針

- `src/components/modal/ByosConfigFields.tsx` をはじめ、UI 内の入力欄で具体例を示しているプレースホルダを洗い出し、`e.g., ` プレフィクスを付与する。
- 既定値が実際に適用される項目や説明文タイプのプレースホルダ（例: `Leave empty for public read-only`）は対象外として区別する。
- 必要に応じ `docs/ui_semantics_conventions.md` 等にプレースホルダ表記規約を簡潔に追記する。
