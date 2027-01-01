# Task 03: Workspace メタ情報変更・競合時のリポジトリ再生成とロード画面ループを修正

## 目的

Workspace のアクセントカラー等の表示メタ情報が変わるたびに `ByosNoteRepository` が再生成されて全画面ロードが走る問題と、ローカルスナップショットとリモートのメタ情報が食い違った際に交互反映で無限ループする問題を解消する。

## 不変条件

- 接続先・モード・プロバイダ・認証スコープ等の接続設定が実質的に変化したとき（ローカル ↔ リモート切替、GitLab プロジェクト / ブランチ変更、S3 バケット / エンドポイント / 認証情報変更等）は、確実に新しい `NoteRepository` インスタンスへ切り替わる。
- リモートメタ情報を反映してよいケース（`allowWorkspaceMetaOverwrite === true` または `!hasPending`）では、最終的な `onRemoteWorkspaceMeta` 通知がリモート値（`pulled.workspace`）のみとなり、古いローカル値が先に通知されない。
- 未同期のローカル変更がある場合（`hasPending === true` かつ `!allowWorkspaceMetaOverwrite`）は、従来どおりローカルの `record.workspace` を保護しリモートメタで上書きしない。

## 非対象・決定済みトレードオフ

- `ByosConfig` の `mode` / `provider` 統合やタグ付きユニオン化（[unify_byos_mode_and_provider.md](../../backlog/pending/unify_byos_mode_and_provider.md)）は本タスクに含めない。
- `notesStore.ts` の `createEffect(options.repository, ...)` の構造変更やローディング UI 自体のデザイン変更は行わない。

## 要件・仕様

- **1. 接続設定が実質的に変わらないときの `activeByosConfig` 参照安定化**
  - `src/stores/workspacesStore.ts` の `activeByosConfig` で、接続設定の内容等価判定（`ByosConfig` の全フィールド値の浅い比較）を導入し、表示メタ情報（`name` / `icon` / `accent` / `showNoteDate` / `noteDateFormat` / `focusNoteDateFormat` / `readOnlySortBy` / `remoteMetaSynced`）のみの更新で新しい参照が返らないようにする。
  - `activeByosConfig` は `noteRepositoryStore.ts` だけでなく `byosAuthStore.ts`（`loadSession()` 再実行）および `byosSyncStore.ts`（`resetSyncIssue('authAndTransient')` 実行）からも参照されているため、`createNoteRepositoryMemo` 側のみの回避策は採らない。
- **2. `pullAndOverwriteSnapshot()` の二重 `onRemoteWorkspaceMeta` 通知の解消とスナップショット同期**
  - `src/repositories/byosNoteRepository.ts` の `pullAndOverwriteSnapshot()` におけるリビジョン一致・`notModified` 分岐で、以下のマトリクスに従って `onRemoteWorkspaceMeta` を最大 1 回だけ通知する（または不要なら通知しない）。

| `hasPending` | `allowWorkspaceMetaOverwrite` | `pulled.workspace` | `record.workspace` | `onRemoteWorkspaceMeta` への通知 | `snapshotStore` の `workspace` 更新         |
| ------------ | ----------------------------- | ------------------ | ------------------ | -------------------------------- | ------------------------------------------- |
| `false`      | 任意                          | あり               | あり / なし        | `pulled.workspace` のみ（1 回）  | `pulled.workspace` と異なる・未保存なら更新 |
| `false`      | 任意                          | なし               | あり               | `record.workspace`（1 回）       | 更新なし                                    |
| `false`      | 任意                          | なし               | なし               | なし（0 回）                     | 更新なし                                    |
| `true`       | `true`                        | あり               | あり / なし        | `pulled.workspace` のみ（1 回）  | `pulled.workspace` と異なる・未保存なら更新 |
| `true`       | `true`                        | なし               | あり               | `record.workspace`（1 回）       | 更新なし                                    |
| `true`       | `true`                        | なし               | なし               | なし（0 回）                     | 更新なし                                    |
| `true`       | `false`                       | あり / なし        | あり               | `record.workspace`（1 回）       | 更新なし                                    |
| `true`       | `false`                       | あり / なし        | なし               | なし（0 回）                     | 更新なし                                    |

- リビジョン一致・`notModified` 分岐で `pulled.workspace` を採用し、かつ `record.workspace` と内容が異なる（または未保存の）場合は、`snapshotStore` 側の `workspace` も `pulled.workspace` で更新する。未更新のままにすると次回の `loadFromLocalCache()` で古い `record.workspace` が再び通知されて巻き戻るため。
- `loadFromLocalCache()` 自体に直接通知抑制オプションを渡すなど、既存呼び出し箇所への影響が最小で読みやすい形を採用する。
- **3. 単体テスト**
  - `src/stores/workspacesStore.test.ts` で、同一接続先のまま表示メタ情報のみを更新した場合（`updateWorkspaceAccent` / `updateWorkspace` / `applyRemoteWorkspaceMeta`）に `activeByosConfig()` が `toBe` で同一参照を維持すること、および接続設定変更時は別参照に切り替わることをアサートする。
  - `src/stores/noteRepositoryStore.test.ts` で、同一接続先のまま `accent` / `name` 等の表示メタ情報のみを更新しても `NoteRepository` インスタンス参照が `toBe` で同一のまま維持されること、および接続設定変更時は別インスタンスに切り替わることをアサートする。
  - `src/repositories/byosNoteRepository.test.ts` で、リビジョン一致 / `notModified` かつローカルとリモートの `workspace` が異なる場合を含め、上記マトリクス全行について `onRemoteWorkspaceMeta` の呼び出し引数・回数（古いローカル値が先に渡されないこと・0 回のケース）および `snapshotStore` の `workspace` 更新有無をアサートする。

## 完了条件

- 上記「要件・仕様」およびマトリクスの全項目が実装・単体テストでアサート済みであること。
- 完了報告時に、要件・マトリクス行と実装箇所・検証手段（実際にアサートしている制約）の対応表を提示すること。
- `npm run verify`（`format:check` / `lint` / `test` / `build` / `check:web-bundle`）がパスすること。
- ストア層・リポジトリ層の結合面を変更するため、`npm run build` 後に対象範囲の `npx playwright test --project=blink` がパスすること。
