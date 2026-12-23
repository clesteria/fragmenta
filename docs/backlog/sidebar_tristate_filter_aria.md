# サイドバー 3 状態フィルタの `aria-pressed` 表現整理

- **想定区分（目安）**: PATCH

## 概要

サイドバー内の組み込みフィルタおよびカラーフィルタにおいて、Include / Exclude / 未適用の 3 状態が 2 値 `aria-pressed` に丸められている点について、表現方針を整理・統一する。

## 現状と課題

- `src/components/layout/SidebarBuiltinFilters.tsx`（L113, L148, L188, L228）の Untagged / Pinned / Chained / Image ボタン、および `src/components/layout/SidebarQuickFilters.tsx`（L82）のカラーフィルタボタンは、内部的に Include / Exclude / 未適用の 3 状態を持つ。
- サイドバー側のボタンでは「Include または Exclude のいずれかが適用中」を 2 値に丸めて `aria-pressed={isActive()}` としており、Exclude 適用中も `aria-pressed="true"` となるため、支援技術上 Include との区別がつかない。
- Include / Exclude の区別はパンくず側で公開されているものの、サイドバー単体での意味設計が `docs/ui_semantics_conventions.md` に明記されていない。

## 対応方針

- 以下のいずれかに方針を決定し、実装と `docs/ui_semantics_conventions.md` を整合させる。
  - **方針 A（現行の 2 値表現を仕様として明文化）**: サイドバーは「適用中 / 未適用」の 2 値表現、Include / Exclude の区別はパンくず側の責務である旨を規約に明記する。
  - **方針 B（3 状態をサイドバー側でも公開）**: `aria-pressed` を外し、`aria-label` に Include / Exclude 状態を含めて `TriStateChip` と同じ考え方に揃える。
- 方針 B を採用する場合は、該当ボタンを参照する既存 E2E テストのアクセシブルネーム検証（例: `e2e/filters-and-decks.spec.ts` の `/^Pinned\s+\d+$/` 等）への影響を確認・更新する。
