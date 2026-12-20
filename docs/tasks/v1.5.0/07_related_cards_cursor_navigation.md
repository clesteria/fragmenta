# Task 07: Related Cards 内カーソル操作の実装

## 目的

フォーカスビュー内の `Related Cards`（2 列メイソンリー）に、本体（`CardChainFocusModal`）と揃った矢印キー移動・`Enter` 遷移のカーソル操作を実装する。

## 要件・仕様

- **前提**
  - [03_infinite_scroll_hook_and_related_cards.md](./03_infinite_scroll_hook_and_related_cards.md) で 2 列メイソンリー構造が確定していること。
  - [04_logical_focus_action_and_region_memory.md](./04_logical_focus_action_and_region_memory.md) のアクション定義を利用できること。
- **ドロワー開閉キー**
  - フォーカスビュー表示中に `r` で `Related Cards` ドロワーを開く（サイドバーのタグリネーム `r` とは表示スコープが分離されているため競合しない）。
  - ドロワー表示中の `Escape` はドロワーのみを閉じる（閉じた後の再度の `Escape` でフォーカスビューを閉じる段階的キャンセル）。
- **カーソル移動・遷移**
  - [CardRelatedSection.tsx](../../../src/components/modal/CardRelatedSection.tsx) 内で、矢印キーによるカーソル移動・視覚ハイライト・`Enter` での該当カード遷移に対応する。
  - ドロワー内のスクロール領域（`overflow-y-auto`）でカーソル項目が見切れないよう追従スクロールする。
  - 無限スクロールの追加描画前後でもカーソル位置が破綻しないこと。
- **本体カーソルとの境界制御**
  - ドロワーが開いている間は [CardChainFocusModal.tsx](../../../src/components/modal/CardChainFocusModal.tsx) 本体のカーソル操作と干渉させない。
  - 対象カードが切り替わった際、またはドロワーを閉じて再度開いた際にカーソル状態を適切にリセットする。
- **テスト**
  - 2 列・1 列での矢印移動・`Enter` 遷移・カード切り替え時リセット・本体カーソルとの非干渉を確認する単体テスト／E2E を追加する。

## 完了条件

- フォーカスビュー表示中に `r` で `Related Cards` ドロワーを開き、`Escape` でドロワーのみ閉じられること。
- `Related Cards` ドロワー内で矢印移動と `Enter` 遷移が動作し、フォーカスビュー本体のカーソルと干渉しないこと。
- 対象カード切り替え時にカーソル状態が初期化されること。
- `npm test` および `npm run build` がパスすること。
