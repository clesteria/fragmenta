# カード選択モード導入とカーソル時 FAB・選択ショートカットの統一

- **想定区分（目安）**: MINOR

## 概要

一覧画面における編集可能時のカード操作モデルを「シングルクリック＝フォーカス表示、長押し／`Cmd / Ctrl + クリック`／カーソル選択／`Cmd + A`＝選択モード突入」へ刷新し、非選択モード時のカーソル用 FAB を単独選択時と同等の `SingleCardActionFabs` へ統一するとともに、カーソル選択ショートカットを `z` から `Space` へ移行する。

## 現状と課題

- **カーソル表示時と単独選択時の FAB 能力差**:
  - [App.tsx](../../src/App.tsx) のカーソル用 [SingleCardActionFabs](../../src/components/ui/SingleCardActionFabs.tsx) には `Open focus (Enter)`・`Copy share link (s)`・`Edit (e)` のみが渡されており、連結先作成・本文コピー・ピン留め／解除・削除および数字キー `1`〜`4` が利用できない。
  - 一方、[BulkActionBar](../../src/components/layout/BulkActionBar.tsx) 内の単独選択用 `SingleCardActionFabs` には `Copy share link (s)` が渡されていない。
- **単独選択＋カーソル移動時の操作対象のねじれ**:
  - [App.tsx](../../src/App.tsx) の `handleLogicalFocusAction`（`confirm` / `Enter`）はカーソル表示中のカード（`activeCursorNote`）を優先してフォーカスするのに対し、`editableTargetNote`（`e` / `s`）や `BulkActionBar` の操作（`1`〜`4`・ピン留め等）は `singleSelectedNote` を対象としており、1 枚選択した状態でカーソルを移動すると同じ単体向け FAB 列内で操作対象が分裂する。
- **シングルクリックの導線とショートカット**:
  - 編集可能時は [App.tsx](../../src/App.tsx) の `MasonryGrid` `onNoteClick` が選択トグルになっており、カードを読む／チェーンを確認するだけの閲覧操作に 2 手間かかる（閲覧専用時と挙動が異なる）。
  - カーソル上の選択トグルに `z` を割り当てているが、通常スクロールには `PageUp` / `PageDown` を主に使うため、一覧選択の標準的なキーである `Space` へ移行したい。

## 対応方針

- **通常モードと選択モードの明確な分離**:
  - **通常モード（未選択時）**: シングルクリック／タップでフォーカスビューを起動する。トップバーのモード切替スイッチは設けず、画面専有を増やさない。
  - **選択モード突入**: カード長押し（モバイル・PC 共通のポインタ操作）、`Cmd / Ctrl + クリック`（PC での高速な選択開始）、カーソル上の選択ショートカット（キーボード操作）、または `Cmd / Ctrl + A`（全選択）で選択モードへ移行する。
  - **選択モード中**: シングルクリック／タップ（および `Cmd / Ctrl + クリック`）で選択トグルを行う。`Escape`、メイン領域のカード外余白クリック（`BulkActionBar` やポップオーバー等の操作 UI へのクリックは除外）、または選択件数が 0 件になった時点で選択解除＋通常モードへ自動復帰する。
- **FAB 構成の統一と役割整理**:
  - 非選択モードのカーソル表示時に出す `SingleCardActionFabs` を、単体向け操作のフルセット（Focus / Share / Link / Copy / Pin / Delete / Edit およびショートカット `Enter` / `s` / `1`〜`4` / `e`）に統一する。
  - 選択モード中の [BulkActionBar](../../src/components/layout/BulkActionBar.tsx) は一括操作（タグ追加・タグ削除・色変更・ピン留め・削除、あるいは件数に応じた整理）へ責務を寄せ、単独選択＋カーソル移動時の操作対象のねじれをなくす。
- **長押し判定とテキスト選択の競合回避**:
  - [CardItem.tsx](../../src/components/masonry/CardItem.tsx) は `select-text` および `hasTextSelectionWithin` を持つため、長押し開始後のポインタ移動閾値で長押しタイマーをキャンセルするなど、スクロールやドラッグによるテキスト選択を阻害しない判定を導入する。
- **選択ショートカットの `z` → `Space` 移行**:
  - [useGlobalShortcuts.ts](../../src/hooks/useGlobalShortcuts.ts) の `dispatchGlobalShortcut` における `toggleSelect` トリガーを `'z'` から `' '`（`Space`）へ変更する。
  - `Enter` と同様に `isInteractiveTarget`（[isInteractiveElementTarget](../../src/hooks/useGlobalShortcuts.ts)）時は `false` を返してボタンやリンク上の標準 `Space` 操作を妨げず、またカーソル非表示時は `false` を返してブラウザ標準の `Space` スクロールを維持する。
  - ヘルプモーダル（`ShortcutHelpModal.tsx`）および関連ドキュメント・E2E テスト・単体テストを更新する。
