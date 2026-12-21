# Task 01: トップバー検索ボタンの枠線削除とフローティング検索 UI の整理

## 目的

トップバー左側の検索ボタンから常時表示の枠線を削除して他のトップバーボタンと見た目・当たり判定を統一しつつ、外した枠線・角丸の表現をフローティング検索入力欄へ移し、PC のみ不要な二重外枠を解消する。

## 要件・仕様

- **検索トリガーボタン（`src/components/layout/TopActionBar.tsx`）**
  - 常時枠線（`border-2` / `border-th-border-strong` / `border-th-accent`）を削除し、他ボタン（モバイルのサイドバー開閉ボタン・ソートボタン・通常時のメニューボタン）と同じ `h-8 w-8 rounded-lg` の当たり判定・ベーススタイルに揃える。
  - 非アクティブ時は `text-th-text-muted hover:bg-th-sidebar hover:text-th-text` とする。
  - アクティブ状態（検索パネル開閉中・条件適用中）は `bg-th-accent-soft text-th-accent-text` および既存のインジケータドット／件数バッジで示す。
  - 角丸変更（`rounded-full` → `rounded-lg`）に伴い、PC のインジケータドットおよびモバイルの条件件数バッジの位置が崩れないことを確認する。
- **フローティング検索入力欄・外枠パネル（`src/components/layout/TopActionBar.tsx`）**
  - 検索入力欄コンテナの角丸をピル型（`rounded-full`）に変更し、枠線を検索ボタンから削除したのと同じ色・太さ（`border-2 border-th-border-strong`、フォーカス時は `focus-within:border-th-accent`）にする。
  - `rounded-full` 化に合わせて左右パディングと右側クリアボタン位置を微調整する。
  - **PC（`md:` 以上）**: 入力欄のみが配置されるため、入力欄を囲う外枠パネル（`searchPanelEl`）の背景・枠線・影・余白を無効化（`md:border-0 md:bg-transparent md:p-0 md:shadow-none` 等）し、背面カードとの境界用の影は入力欄コンテナ自体へ移す。
  - **モバイル**: 適用中条件（`FilterBreadcrumbBar` の `variant="vertical"`）と同居する「フローティング検索条件ウィンドウ」であるため、外枠パネル（背景・枠線・影・余白）は維持する。

## 完了条件

- 検索ボタンの枠線が削除され、他のトップバーボタンとサイズ・角丸・通常時／ホバー時のスタイルが統一されていること。
- 検索パネル開閉中・条件適用中のアクティブ表示、PC インジケータドット、モバイル件数バッジが視覚的に破綻しないこと。
- フローティング検索入力欄がピル型・`border-2 border-th-border-strong`（フォーカス時 `border-th-accent`）になり、クリアボタンを含め表示が崩れないこと。
- PC では二重外枠がなくピル型入力欄のみがフロート表示され、モバイルでは外枠付きパネル内に検索入力欄と適用中条件メニューが収まること。
- `npm test` および `npm run build` がパスすること。
- E2E テストを追加・変更した場合は、対象 spec がパスすること。
