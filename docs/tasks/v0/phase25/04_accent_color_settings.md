# Task 04: アクセントカラー変更設定とワークスペースアイコン背景の統一

## 目的

アプリ全体で固定の青色になっているアクセントカラー（付箋選択枠・アクティブボタン等）をユーザーが好みの色へ変更できるようにし、合わせてワークスペースアイコンの背景色もアクセントカラーへ統一する。

## 要件・仕様

- **テーマ・アクセントカラー永続化と FOUC 防止（[src/hooks/useTheme.ts](../../../../src/hooks/useTheme.ts), [public/theme-init.js](../../../../public/theme-init.js)）**
  - 保存単位はアプリ全体（`localStorage`、例: `fragmenta_accent_v1`）とする。
  - カラープリセットは付箋カラーから背景に埋没する「デフォルト」を除いた 6 色（`red`〔既定〕 / `amber` / `green` / `blue` / `purple` / `gray`）とする。
  - 初期描画時のチラつき（FOUC）を防ぐため、[public/theme-init.js](../../../../public/theme-init.js) でも `document.documentElement.dataset.accent` を同期適用する。
- **CSS カラートークン定義（[src/index.css](../../../../src/index.css)）**
  - `[data-accent="..."]` および `.dark[data-accent="..."]` で 6 色分の派生トークン（`--th-accent`, `--th-accent-hover`, `--th-on-accent`, `--th-accent-soft`, `--th-accent-text`, `--th-selected-bg`）を定義し、ライト／ダーク双方で適切なコントラストを維持する。
- **TopActionBar メニューのアクセントカラー選択 UI（[src/components/layout/TopActionBar.tsx](../../../../src/components/layout/TopActionBar.tsx), [src/App.tsx](../../../../src/App.tsx)）**
  - 表示・操作メニュー内に「アクセントカラー」行を設け、右側に `<選択中の色アイコン＋選択中の色名>` のトリガーボタンを配置する。
  - トリガーボタンをクリックすると、メニューコンテナ内で 6 色の丸スウォッチ横並びポップアップを展開し、選択で即座に適用する（`useDismissableLayer` と干渉せずメニュー外にはみ出さない位置へ配置する）。
- **ワークスペースアイコン背景の統一（[src/components/layout/SidebarWorkspaceSection.tsx](../../../../src/components/layout/SidebarWorkspaceSection.tsx), [src/components/modal/WorkspaceModal.tsx](../../../../src/components/modal/WorkspaceModal.tsx)）**
  - 現在黄色背景（`bg-[var(--th-warning)] text-[var(--th-on-warning)]`）になっているワークスペースアイコンの背景・文字色を `bg-[var(--th-accent)] text-[var(--th-on-accent)]` へ統一する（未同期ドット等の警告表示用 `--th-warning` は維持する）。
- **単体テストの整備**
  - アクセントカラー設定の読み込み・保存・不正値フォールバック・`data-accent` 属性反映を検証する単体テストを追加する。

## 完了条件

- `TopActionBar` のメニューから「アクセントカラー」の現在色ボタンをクリックして 6 色スウォッチポップアップを開き、色を変更するとアプリ全体のアクセントカラーおよびワークスペースアイコン背景色が即座に切り替わること。
- リロード後も選択したアクセントカラーが維持され、初期描画時に既定色から一瞬切り替わるチラつきが起きないこと。
- ライト／ダークテーマ双方でボタン文字や選択背景のコントラストが保たれていること。
- `npm test`、`npm run lint`、および `npm run build` がパスすること。
