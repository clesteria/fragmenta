# モーダル共通基盤（Escape キー制御・背景オーバーレイ）の整備

## 概要

各モーダルコンポーネントに個別実装されている `Escape` キー閉じ処理と背景オーバーレイ（`fixed inset-0`）を共通ラッパーまたは共通フックへ統合し、多重モーダル時の挙動安全性と見た目の統一感を確保する。

## 現状と課題

- `ConfirmDialog`、`WorkspaceEditModal`、`DeckModal`、`NoteSortOrderModal`、`NoteDetailModal`、`NoteChainFocusModal`、`SettingsModal`、`WorkspaceModal`、`ImageLightboxModal` の 9 箇所それぞれに `window.addEventListener('keydown', ...)` と背景オーバーレイの JSX が重複している。
- `Escape` キーのイベント登録方式に統一感がない。
  - `ConfirmDialog.tsx`・`WorkspaceEditModal.tsx`・`DeckModal.tsx` はキャプチャフェーズ（`true`）＋ `stopImmediatePropagation()` を使用。
  - `NoteSortOrderModal.tsx`・`NoteDetailModal.tsx` はバブリングフェーズ（`true` なし）・`stopPropagation` なしを使用。
- 二重モーダル・多重ダイアログ（例: `WorkspaceModal` → `WorkspaceEditModal`、親モーダル → `ConfirmDialog`）において、各親モーダル側が `editModalState !== null` や `isConfirmingDiscard` などの手書きガードで抑止しており、実装漏れがあると `Escape` 押下時に背面モーダルまで一気に閉じてしまうリスクがある。
- 背景オーバーレイのクラスも `bg-black/50 backdrop-blur-[2px]`、`bg-black/50 backdrop-blur-[1px]`、`bg-black/55 backdrop-blur-[1px]` と微差が混在している。

## 対応方針

- モーダルスタック（最前面モーダルの識別、またはポータル＋スタック管理）を導入し、**二重モーダル以上の重なりでも `Escape` キー押下時は常に最前面のモーダル／ダイアログのみが閉じ、背面モーダルが一気に閉じない**ことを保証する。
- 背景オーバーレイのスタイル（`bg-black/50` や `backdrop-blur` 等、ライトボックス用の濃い背景など用途別バリエーションを含む）を共通モーダルラッパー（例: `ModalOverlay` / `ModalContainer`）に集約する。
- `SettingsModal.tsx` 内の独自ダイアログ（インポート反映先選択）など、サブダイアログも共通オーバーレイ・`Escape` スタックの対象に含める。
- 移行時は既存の二重モーダル経路（ワークスペース一覧 → 編集、各種編集モーダル → 破棄確認ダイアログ、詳細モーダル → ライトボックス等）で `Escape` 挙動の回帰テスト・手動検証を行う。
