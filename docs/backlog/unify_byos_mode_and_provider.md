# ByosConfig の mode と provider の整理（統合・タグ付きユニオン化）

- **想定区分（目安）**: PATCH

## 概要

現行の `ByosConfig` は `mode: 'local' | 'remote'` と `provider: 'gitlab' | 's3'` を分け、全プロバイダ分のフィールドをフラットに保持している。将来的なプロバイダ追加や型安全性・保存データ簡潔化の観点から、`mode` と `provider` を統合する構造へ見直す案を記録する。

> [!NOTE]
> エクスポート／インポート時の非機密 `byosConfig` 抽出（[export_with_remote_config.md](./export_with_remote_config.md)）や大規模ファイル分割（[split_large_core_modules.md](./split_large_core_modules.md)）とも隣接するテーマ。

## 現状と課題

- `mode: 'local'` なのに `provider: 's3'` や `gitlabUrl` / `s3Bucket` が残るなど、不正な組み合わせが型上・データ上ともに表現できてしまう。
- 各所で `mode === 'remote' && provider === 's3'` のような二重ガードが発生しやすい。
- `settings.json` やエクスポート JSON で未使用プロバイダ側のフィールドを除外する後処理が必要になっている。

## 対応方針

実装時に以下のいずれかの案を選定して進める。

- **案 A: タグ付きユニオン（Discriminated Union）化**
  - `local` を 1 バリアントに含め、各バリアントに必要なフィールドのみを保持する。
  - 例: `{ kind: 'local' } | { kind: 'gitlab'; url; projectId; branch; clientId } | { kind: 's3'; endpoint; region; bucket; forcePathStyle; publicUrl }`
  - 不正な組み合わせや未使用フィールド混入を型レベルで防げる。
  - リモート判定は `config.kind !== 'local'` の型ガードで代替する。
  - Local / Remote 切替時に入力値を保持したい UX が必要なら、永続データモデルではなく UI フォーム側の一時状態として持つ。
- **案 B: `mode` への統合（`provider` 廃止）**
  - 現行のフラット構造を大きく変えずに、`mode: 'local' | 'gitlab' | 's3'` の単一フィールドへ統合して `provider` をなくす。
  - タグ付きユニオン化ほど大掛かりなデータ構造移行をせず、`mode` と `provider` の二重管理だけを解消できる。
  - 一方で、未使用プロバイダ側のフィールドが同一オブジェクトに残りうる点は別途整理が必要。
