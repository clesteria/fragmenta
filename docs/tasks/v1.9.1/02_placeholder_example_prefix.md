# Task 02: 例示プレースホルダへの `e.g. ` プレフィクス統一

## 目的

`my-fragmenta-bucket` のように空欄時に既定値が適用されないにもかかわらず例示プレースホルダにプレフィクスがない項目を是正し、既存の `DeckModal.tsx`・`WorkspaceEditModal.tsx` の表記に合わせて `e.g. `（カンマなし）へ統一する。

## 要件・仕様

- **例示プレースホルダの洗い出しと統一**
  - 空欄時に既定値が適用されず、入力値の具体例を示しているプレースホルダに `e.g. `（カンマなし）プレフィクスを付与する。
  - 全コンポーネント（`src/components/`）確認済みで、対象は `src/components/modal/ByosConfigFields.tsx` 内の以下 4 箇所:
    - `username/my-notes` → `e.g. username/my-notes`
    - `https://<account>.r2.cloudflarestorage.com` → `e.g. https://<account>.r2.cloudflarestorage.com`
    - `my-fragmenta-bucket` → `e.g. my-fragmenta-bucket`
    - `https://pub-xxxx.r2.dev` → `e.g. https://pub-xxxx.r2.dev`
- **対象外の区別**
  - 空欄保存時に既定値が補完される項目（`https://gitlab.com`、`main`、`auto / ap-northeast-1`）は例示ではないため対象外とする。
  - 説明文・マスクタイプのプレースホルダ（例: `Leave empty for public read-only`、`Client ID issued by ...`、`••••••••`）も対象外とする。
- **既存 E2E ロケータの更新**
  - `e2e/byos-mock.spec.ts` 内の `getByPlaceholder`（`https://<account>.r2.cloudflarestorage.com`、`my-fragmenta-bucket`、`username/my-notes`）を新しいプレースホルダ表記へ更新する。
- **規約ドキュメント**
  - 必要に応じ `docs/ui_semantics_conventions.md` にプレースホルダ表記規約を簡潔に追記する。

## 完了条件

- 対象の例示プレースホルダに `e.g. ` プレフィクスが統一付与されており、対象外（既定値適用・説明文タイプ）は変更されていないこと。
- 関連する単体テスト・E2E テストのロケータ（`e2e/byos-mock.spec.ts` 等）が更新されていること。
- `npm test` および `npm run build` がパスすること。
- 既存 E2E テストを変更した場合は、対象 spec の `--project=blink` がパスすること。
