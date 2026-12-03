# Task 09: About・保存先設定・免責モーダルの UI 改善と免責文言整理

## 目的

Task 06 で分割した `AboutModal`、`StorageSettingsModal`、`DisclaimerModal` のレイアウト・視認性・情報密度を改善し、重複している免責文言の役割分担を整理する。

## 要件・仕様

- **`AboutModal` の macOS 風中央レイアウト刷新（`src/components/modal/AboutModal.tsx`）**
  - アプリアイコンを現行（`h-9 w-9`）の約 2 倍サイズ（`h-16 w-16` 〜 `h-20 w-20` 程度）に拡大し、モーダル内コンテンツを全体的に中央揃え・十分な上下余白付きにする。
  - アプリ名のフォントサイズを大きくし、下の余白を広めに取る。
  - 配布元リポジトリとビルド情報を枠なしの同一グループとしてまとめ、両方とも通常文字色（`--th-text`）寄りのトーンに揃える。
  - 権利者（`Copyright ...`）とライセンス（`AGPL-3.0`）は `<dt>` 見出しをなくし、権利者行をアイコン・アプリ名の下へ、ライセンス行を下部フッターの直上（下余白付き）へ配置する。
  - 右下フッターの「免責」「サードパーティライセンス」は配置を維持し、リンク強調色ではなく控えめな文字色（`--th-text-muted` 等）にする。
- **`StorageSettingsModal` のスリム化と視認性改善（`src/components/modal/StorageSettingsModal.tsx`）**
  - GitLab / S3 設定項目を囲っている外枠コンテナ（`rounded-xl border bg-[var(--th-subbar)] p-3.5`）を撤廃し、他モーダルと揃えたフラットな構成にする。
  - S3 互換設定内の黄色い注意書き（CORS・最小権限ポリシー・公開閲覧）をフォーム直列配置から外し、案内ボタンから開く子モーダル（`z-[60]`、`useModalEscape` 対応）へ分離して縦幅を抑える。
  - 保存先免責文言（`STORAGE_LOCAL_NOTICES` / `STORAGE_REMOTE_NOTICES`）に、S3 注意書き（`--th-warning-*`）とは別色の注意を引く文字色または背景色（例: `--th-danger-soft` / `--th-accent-soft` 等、エラー誤認を避けたトーン）を適用する。
- **免責事項の重複整理（`src/domain/disclaimer.ts`, `src/domain/disclaimer.test.ts`, `src/components/modal/DisclaimerModal.tsx`）**
  - `STORAGE_REMOTE_NOTICES` と文言が重複している外部連携の個別運用注意を整理し、`DisclaimerModal` はアプリ全般の包括的な免責（無保証 AS IS および利用責任の一般事項）、`StorageSettingsModal` は選択中保存先の実務上の注意点という役割分担にする。
  - 変更に合わせて `src/domain/disclaimer.test.ts` を更新する。

## 完了条件

- `AboutModal` が中央揃え・アイコン拡大・公開鍵非表示（コピーボタンのみ）・フッター控えめ色で表示されること。
- `StorageSettingsModal` の二重枠がなくなり、S3 注意書きが別モーダルで閲覧でき、保存先免責が S3 注意と別色で強調されていること。
- `DisclaimerModal` と `StorageSettingsModal` の免責文言の重複が解消されていること。
- `npm test` および `npm run build` がパスすること。
