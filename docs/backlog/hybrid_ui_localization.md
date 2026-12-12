# UI 言語の英語ベース化と重要文章の日英切り替え

## 概要

カタカナ置換中心の単語・概念ラベルやシステムエラーは英語へ統一しつつ、確認ダイアログや免責・データストア注意事項など読解と判断を要する文章のみ日英で切り替えられるハイブリッド方式の UI 言語対応を行う。

> [!NOTE]
> 旧案（i18n なしで UI 全体を英語単一化する `rejected/english_ui_localization.md`）を置き換えたもの。重要文章のみ日英選択可能にするハイブリッド方針として再整理している。

## 現状と課題

- UI 文言全体が日本語固定となっており、BYOS や Markdown / DAG 型 PKM に関心を持つ英語圏ユーザーにとって試用時の参入障壁になっている。
- 一方で `Tag` / `Workspace` / `Deck` 等の概念名をカタカナ（「タグ」「ワークスペース」「デッキ」）へ機械的に置き換えるための辞書維持コストは費用対効果が低い。
- `src/domain/`, `src/repositories/`, `src/byos/`, `src/storage/` は `solid-js` 非依存の純粋 TypeScript 層として維持する規約（[AGENTS.md](../../AGENTS.md)）がある。

## 対応方針

- **言語方針の境界定義**:
  - **英語固定**: 単語・短句の UI ラベル（`Tag`, `Workspace`, `Deck`, `Chain`, 操作ボタン等）、モーダルヘッダ（`ModalHeader` タイトルおよび呼び出しリンク、`Disclaimer` 等）、`aria-label`（[ui_semantics_conventions.md](../ui_semantics_conventions.md) 準拠）、通信・認証・I/O 系のシステムエラーメッセージ。
    - 確認ダイアログ（`ConfirmDialog` 等）の `DialogShell` `aria-label` も英語固定（`Confirm` 等）とし、表示用の文章見出し（`h3`）とは分離する。
    - `aria-label` 以外の既存 `aria-*`（`aria-hidden`, `aria-expanded`, `aria-pressed`, `aria-live`, `aria-checked`, `aria-modal`, `aria-haspopup`, `aria-selected`）は真偽値または仕様固定トークンのため、言語非依存のまま維持する。
  - **日英切り替え対象**: 不可逆操作の確認ダイアログや競合・移行確認モーダルの本文（リード用 `h3` を含む）、設定画面の説明文、[disclaimer.ts](../../src/domain/disclaimer.ts) の免責事項・データストア注意事項など、利用者に正しく読ませて判断を促す文章。
    - 1 つのモーダル内で枠組み（ヘッダ・操作ボタン・`aria-label`）が英語、説明・確認の文章ブロック（`h3` + `p`）が選択言語となる混在は本方針の意図通りであり許容する。
  - 日本語文章内での概念名表記ルール（`Workspace` 等を英語のまま混在させるか）を明確化し、翻訳漏れと誤認されないよう設計書・ルールへ明記する。
- **実装方式**:
  - 外部ライブラリを追加せず、レイヤ分離規約と型安全性を満たす純粋 TypeScript の軽量辞書ヘルパーを導入する。
  - 右上メニュー（[TopActionBar.tsx](../../src/components/layout/TopActionBar.tsx)）のカラーテーマ選択と同列に言語切替 UI を配置し、`VITE_*` 環境変数によるビルド時初期値指定とユーザー選択の永続化に対応する。
- **スコープ分割**:
  - **第 1 段階（英語固定対象の英語化）**: 英語固定とする UI ラベル・`aria-label`・モーダルヘッダ・システムエラー等の英語化と、影響する単体・E2E テストの追従（辞書機構や言語状態は未導入）。
  - **第 2 段階（2 言語切り替え対象の対応）**: 軽量辞書・言語設定の永続化・`TopActionBar` の切替 UI・重要文章（`disclaimer.ts` や確認ダイアログ本文・`h3` 等）の日英対応とテスト追加。
  - **第 3 段階（周辺ドキュメント等）**: `README.md` やサンプルデータの英語対応は後続として切り分ける。
