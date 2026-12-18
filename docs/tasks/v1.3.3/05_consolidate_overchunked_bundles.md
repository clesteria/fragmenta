# Task 05: オーバーチャンク解消とチャンク分割粒度の整理

## 目的

`npm run build` で出力される JS チャンクのうち、個別の `lazy()` 分割および共有小モジュールの自動切り出しによって生じている極小チャンク群（数百バイト〜数 KB 単位のオーバーチャンク）を解消し、初期ロード対象を増やさずに利用モードと機能スコープに応じた適切なチャンク粒度へ整理する。

## 要件・仕様

- **全体方針（利用モード・機能スコープ単位のチャンク整理）**
  - 初期ロード対象（`index-*.js` / `vendor-solid-*.js` / `vendor-icons-*.js` / `index-*.css`）には遅延ロード対象の UI・ユーティリティを混入させない。
  - 遅延ロードチャンクはコンポーネント単位で機械的に細分化せず、利用モード（公開閲覧モード・通常編集／ワークスペース管理モード）や同時に使われやすい機能スコープ単位で適切な粒度（目安として 1 チャンクあたり数十 KB〜100 KB 程度以下、極小チャンクを乱立させない）へグルーピングする。
  - モーダル関連を無条件に 1 チャンク（約 150 KB）へ束ねるのではなく、モードによって不要になるものは分ける方針でスコープを設計する。たとえば公開閲覧でも使い得る軽量・閲覧／認証系（`PublicAuthModal`, `AboutModal`, `DisclaimerModal`, `ImageLightboxModal`, `ShortcutHelpModal` 等）と、通常編集・ワークスペース管理系（`CardWriteModal`, `CardChainFocusModal`, `CardSortOrderModal`, `WorkspaceModal`, `DeckModal`, `ImportConfirmModal`, `WorkspaceSwitchConfirmModal` 等）のように利用文脈に応じた境界を整理する。
  - `BulkActionBar` / `TagManageBar` / `RemoteMigrationModal` や、複数チャンクから参照される共有部品（`ModalHeader`, `FieldInput`, `StatusBanner`, `ConflictBanner`, `useModalSubmitShortcut`, `export`, `dataTransfer`, `importData`, `disclaimer` 等）についても、[vite.config.ts](../../../vite.config.ts) の `manualChunks` や [AppModals.tsx](../../../src/components/modal/AppModals.tsx)・[App.tsx](../../../src/App.tsx) の `lazy()` 境界を整理し、数百バイト〜数 KB の独立チャンクが乱立しない帰属にする。
  - 小チャンクとして独立して残るものがある場合は、特定モード専用・初期データ投入用遅延ロードなど、独立している合理的理由が説明できる状態を保つ。
- **検証・ベンチマーク判断**
  - 本タスクはバンドル分割の整理であり、Task 01〜04 のようなリファクタリング前後の実行性能比較を目的としない。通常タスク同等の検証基準と直後のバージョン締めくくり確認（`version-close`）を踏まえ、本タスク単独では `bench:unit` および `bench:e2e` は実施しない。
  - 実装後は `npm test`、`npm run lint`、`npm run build`、および遅延ロード対象 UI の開閉を含む関連 E2E テストで動作を確認する。

## 完了条件

- 実施時点の `npm run build` 出力結果単体を見て、極小チャンクの乱立がなくオーバーチャンクでないと評価できる構成になっていること（独立した小チャンクが残る場合も、その理由が明確に説明できる状態であること）。
- 初期ロード対象（`index-*.js`, `vendor-*`, `index-*.css`）に遅延ロード対象のモーダルや管理 UI が取り込まれていないこと。
- `npm test`、`npm run lint`、`npm run build`、および関連 E2E テストがパスすること。
