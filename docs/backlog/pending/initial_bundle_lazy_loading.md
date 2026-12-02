# 初期表示不要なモーダル・エクスポート処理の遅延ロード化

## 概要

`src/App.tsx` で静的 import のまま残っている `RemoteMigrationModal` や、ユーザー操作時にのみ実行されるエクスポート処理（`buildWorkspaceJsonExport`、`createRepositoryZipBlob` 等）を `lazy()` や動的 `import()` に切り替え、初期バンドル `index-*.js` から分離する。

> [!NOTE]
> `src/App.tsx` 自体の構造整理に関する関連項目として [app_tsx_responsibility_split.md](./app_tsx_responsibility_split.md) も参照。

## 検討メモ・課題

- **保留理由**:
  - 実測のソースマップ内訳上、`index-*.js`（約 220 KB／gzip 約 58.3 KB）には `node_modules` 由来の混入はなく、大半は初期画面や通常操作に必須のアプリコード（`src/components`, `src/hooks`, `src/byos`, `src/repositories` 等）で構成されている。
  - 初期表示不要な残余モジュールの遅延ロード化によるサイズ削減幅は数 KB〜十数 KB 程度にとどまる見込みであり、現時点で投資対効果が小さい。
- **再検討の条件**:
  - 機能追加により初期バンドルサイズ（`index-*.js`）の増大が無視できなくなった段階。
  - `src/App.tsx` の責務分割と合わせて import 境界を整理するタイミング。
