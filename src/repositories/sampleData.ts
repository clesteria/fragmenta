import type { Note, Tag, WorkspaceMeta } from '../types'

const LOCAL_USER_ID = 'local-user'

export const SAMPLE_TAGS: Tag[] = [
  { id: 'tag-guide', user_id: LOCAL_USER_ID, name: '使い方' },
  { id: 'tag-design', user_id: LOCAL_USER_ID, name: '設計' },
  { id: 'tag-ui', user_id: LOCAL_USER_ID, name: 'UI' },
  { id: 'tag-research', user_id: LOCAL_USER_ID, name: '調査' },
  { id: 'tag-reading', user_id: LOCAL_USER_ID, name: '読書メモ' },
  { id: 'tag-idea', user_id: LOCAL_USER_ID, name: 'アイデア' },
  { id: 'tag-ops', user_id: LOCAL_USER_ID, name: '運用' },
]

const tagById = (id: string, source: Tag[] = SAMPLE_TAGS): Tag => {
  const found = source.find((t) => t.id === id)
  if (!found) throw new Error(`Unknown sample tag: ${id}`)
  return found
}

export const SAMPLE_NOTES: Note[] = [
  {
    id: 'note-overview',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**fragmenta の基本概念**\n\nフォルダによる単一階層を持たず、多対多のタグとカードの連結で知識の断片を整理する。\n- 1枚の付箋は200文字以内で独立させる\n- 必要なときだけタグで絞り込んで俯瞰する',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-10T09:00:00.000Z',
    updated_at: '2026-11-16T18:00:00.000Z',
    tags: [tagById('tag-guide'), tagById('tag-design')],
  },
  {
    id: 'note-guide-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['note-guide-2', 'note-guide-3'],
    content:
      '**使い方 1：タグで絞り込む**\n\n左サイドバーのタグを選ぶと、現在表示中の付箋に共起するタグだけが動的に残る。パンくずリストから途中の階層へ戻ることもできる。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:00:00.000Z',
    updated_at: '2026-11-15T12:00:00.000Z',
    tags: [tagById('tag-guide'), tagById('tag-ui')],
  },
  {
    id: 'note-guide-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**使い方 2：付箋をつなげて広げる**\n\n付箋をクリックすると連結構造をワイヤー表示で確認でき、カード右上メニューの「編集」から「次の付箋を作成する」等で連結を広げられる。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:30:00.000Z',
    updated_at: '2026-11-15T14:00:00.000Z',
    tags: [tagById('tag-guide'), tagById('tag-design')],
  },
  {
    id: 'note-guide-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**使い方 3：関連から見つける**\n\n付箋をクリックして開くビュー下部の「関連する付箋」バーを開くと、共通タグを持つ別付箋が自動で並び、思考の繋がりを辿れる。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T11:00:00.000Z',
    updated_at: '2026-11-15T15:00:00.000Z',
    tags: [tagById('tag-guide'), tagById('tag-idea')],
  },
  {
    id: 'note-info-arch',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**情報整理のメモ：分類より再発見性**\n\n最初から完璧なディレクトリ構造を作ろうとすると記録が重くなる。\n\n> 「どこに置くか」ではなく「どう引き出せるか」を優先する',
    color: 'red',
    is_pinned: true,
    created_at: '2026-11-12T08:00:00.000Z',
    updated_at: '2026-11-16T10:00:00.000Z',
    tags: [tagById('tag-reading'), tagById('tag-design'), tagById('tag-ui')],
  },
  {
    id: 'note-portability',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**データ可搬性と外部連携**\n\n左下の設定内にある「一般・データ」から Markdown（ZIP）または JSON として全データを持ち出せる。GitLab 連携で公開閲覧もできる。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-13T09:00:00.000Z',
    updated_at: '2026-11-14T11:00:00.000Z',
    tags: [tagById('tag-ops'), tagById('tag-design'), tagById('tag-research')],
  },
  {
    id: 'note-contrast',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**カードの視認性について**\n\n付箋の色を変えても左端のカラーボーダーで識別しつつ本文はテーマ標準の高コントラスト配色を保つため、Markdown の見出しや強調が読みやすい。',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-14T13:00:00.000Z',
    updated_at: '2026-11-14T16:00:00.000Z',
    tags: [tagById('tag-ui'), tagById('tag-research')],
  },
  {
    id: 'note-untagged-idea',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**メモの断片（未分類）**\n\nあとで整理したいリンクや思いつきは、まずタグなしで置いておき、サイドバーの「未分類」からまとめて見直す。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-16T20:00:00.000Z',
    updated_at: '2026-11-16T20:00:00.000Z',
    tags: [],
  },
]

export const SAMPLE_DEV_TAGS: Tag[] = [
  { id: 'dev-tag-api', user_id: LOCAL_USER_ID, name: 'API設計' },
  { id: 'dev-tag-db', user_id: LOCAL_USER_ID, name: 'DB' },
  { id: 'dev-tag-cli', user_id: LOCAL_USER_ID, name: 'CLI' },
  { id: 'dev-tag-ops', user_id: LOCAL_USER_ID, name: '運用' },
  { id: 'dev-tag-todo', user_id: LOCAL_USER_ID, name: 'TODO' },
]

export const SAMPLE_DEV_NOTES: Note[] = [
  {
    id: 'dev-note-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['dev-note-2', 'dev-note-3'],
    content:
      '**レート制限の方針**\n\n公開エンドポイントはトークンバケット方式で `100 req/min` に制限する。超過時は `429` と `Retry-After` ヘッダを返す。',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-18T09:00:00.000Z',
    updated_at: '2026-11-22T10:00:00.000Z',
    tags: [tagById('dev-tag-api', SAMPLE_DEV_TAGS)],
  },
  {
    id: 'dev-note-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**エラーレスポンス統一**\n\n全エンドポイントで `{ code, message, requestId }` 形式に揃える。内部スタックトレースは本番環境で返却しない。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-18T11:30:00.000Z',
    updated_at: '2026-11-21T14:00:00.000Z',
    tags: [
      tagById('dev-tag-api', SAMPLE_DEV_TAGS),
      tagById('dev-tag-ops', SAMPLE_DEV_TAGS),
    ],
  },
  {
    id: 'dev-note-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['dev-note-4'],
    content:
      '**冪等性キーの導入**\n\n注文確定 `POST /orders` には `Idempotency-Key` ヘッダを必須化し、24時間以内の再送時は同一結果を返す。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T08:15:00.000Z',
    updated_at: '2026-11-22T09:20:00.000Z',
    tags: [
      tagById('dev-tag-api', SAMPLE_DEV_TAGS),
      tagById('dev-tag-todo', SAMPLE_DEV_TAGS),
    ],
  },
  {
    id: 'dev-note-4',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**冪等性テーブルのクリーンアップ**\n\n有効期限切れのキーを毎日 03:00 のバッチで削除する。レコード増加に備えてパーティション分割も検討。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-19T10:00:00.000Z',
    updated_at: '2026-11-22T09:30:00.000Z',
    tags: [
      tagById('dev-tag-db', SAMPLE_DEV_TAGS),
      tagById('dev-tag-todo', SAMPLE_DEV_TAGS),
    ],
  },
  {
    id: 'dev-note-5',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**複合インデックスの順序**\n\n検索条件は `tenant_id` の後に `created_at DESC` を並べる。カーソルページネーションで `OFFSET` を排除する。',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-20T07:45:00.000Z',
    updated_at: '2026-11-20T16:10:00.000Z',
    tags: [tagById('dev-tag-db', SAMPLE_DEV_TAGS)],
  },
  {
    id: 'dev-note-6',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['dev-note-7'],
    content:
      '**設定ファイルの探索順**\n\nCLI はカレントディレクトリの `.toolrc.toml` を最優先し、未配置時は `~/.config/tool/config.toml` を読み込む。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T06:30:00.000Z',
    updated_at: '2026-11-21T12:00:00.000Z',
    tags: [tagById('dev-tag-cli', SAMPLE_DEV_TAGS)],
  },
  {
    id: 'dev-note-7',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**終了コードの規約**\n\n正常 `0`、引数不正 `2`、通信エラー `10` に固定し、CI パイプライン側でリトライ可否を自動判定できるようにする。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-21T13:00:00.000Z',
    updated_at: '2026-11-22T08:40:00.000Z',
    tags: [
      tagById('dev-tag-cli', SAMPLE_DEV_TAGS),
      tagById('dev-tag-ops', SAMPLE_DEV_TAGS),
    ],
  },
  {
    id: 'dev-note-8',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**来週のスプリント確認事項**\n\nステージング環境の証明書更新手順をドキュメント化して、オンコール担当へ共有しておく。',
    color: 'red',
    is_pinned: false,
    created_at: '2026-11-22T08:00:00.000Z',
    updated_at: '2026-11-22T11:15:00.000Z',
    tags: [],
  },
]

export const SAMPLE_WORKSPACES: WorkspaceMeta[] = [
  {
    id: 'ws-guide',
    name: '使い方・基本メモ',
    syncFilePath: 'data/ws-guide.json',
    updatedAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: 'ws-dev',
    name: '開発メモ（サンプル）',
    syncFilePath: 'data/ws-dev.json',
    updatedAt: '2026-11-22T00:00:00.000Z',
  },
]
