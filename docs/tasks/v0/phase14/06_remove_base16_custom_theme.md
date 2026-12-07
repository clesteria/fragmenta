# Task 06: Base16 準拠およびカスタムテーマ機能の廃止と既定テーマ配色への復帰

## 目的

Base16 の 16 色・単一マッピング制約下では、One Dark Pro 本来の引き締まった階調（暗いサイドバー・メイン背景・わずかに浮く付箋）と One Light の視認性を両立できないため、Base16 準拠およびカスタムテーマ機能を廃止し、Phase 13 完了時点の One Light / One Dark Pro 配色定義へ戻す。

## 要件・仕様

- **既定テーマ（One Light / One Dark Pro）配色の復元**
  - `src/index.css` において、`:root`・`.dark` の `--b16-*` パレット定義および共通マッピングを廃止し、Phase 13 完了時点（`fc29fec`）の One Light / One Dark Pro セマンティックカラー定義（`--th-*` 直指定）へ戻す。
  - Task 02 で追加した `.touch-callout-none` および Task 03 で追加した `.animate-wire-flow` は維持し、Task 05 で廃止した `--th-stack-1` / `--th-stack-2` は戻さない。
- **テーマ管理ロジック・ドメイン層の整理**
  - `src/domain/theme.ts`、`src/domain/theme.test.ts`、`src/domain/index.ts` から Base16 パレット解析・変換処理（`BASE16_KEYS`, `Base16Palette`, `parseBase16Scheme`, `getContrastForeground`, `isDarkHex` 等）を削除する（不要になった場合はファイルごと整理）。
  - `src/hooks/useTheme.ts` の `ThemePreference` を `'system' | 'light' | 'dark'` の 3 択へ整理し、`customTheme` / `customThemeRaw` / `applyCustomTheme` / `resetCustomTheme` および `--b16-*` / `data-theme-custom` 操作を削除する（`localStorage` に `'system' | 'light' | 'dark'` 以外の値がある場合は `'system'` として扱う）。
- **設定モーダル・アプリ本体・サンプルデータの整理**
  - `src/components/modal/SettingsGeneralTab.tsx`、`src/components/modal/SettingsModal.tsx`、`src/App.tsx` から `Custom` テーマ選択ボタン、Base16 入力フォーム・パレットプレビュー、および関連 props を削除し、`System / Light / Dark` の 3 カラム構成へ戻す。
  - `src/repositories/sampleData.ts` 内の Base16 カスタムテーマに関する案内文言・サンプルノート（`settings-theme-base16` 等）を `System / Light / Dark` 仕様に合わせて更新する。
- **設計書の更新**
  - `docs/design_spec.md` のテーマ設定および `src/domain/` 構成記述から Base16・`Custom` テーマの記載を削除する。

## 完了条件

- `System / Light / Dark` の 3 択で動作し、One Light / One Dark Pro の配色が Phase 13 完了時点の状態へ戻っていること。
- ソースコードおよび `docs/design_spec.md` に Base16 / カスタムテーマ関連の実装・記述が残っていないこと。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
