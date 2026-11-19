import type { Note, Tag } from '../types'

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

const tagById = (id: string): Tag => {
  const found = SAMPLE_TAGS.find((t) => t.id === id)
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
      '**使い方 2：文脈を連結・分岐する**\n\n付箋の詳細モーダルから「次のノートを作成する」またはリンク設定を使うと、連続・分岐するカードとして辿れる。',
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
      '**使い方 3：関連から見つける**\n\n編集モーダルの枠外下部には、共通のタグを持つ別付箋が自動で並ぶ。フォルダを掘り返さなくても思考の繋がりを辿れる。',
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
      '**データ可搬性と外部連携**\n\n左下のエクスポートから Markdown（ZIP）または JSON として全データを持ち出せる。GitLab 連携を使えば公開閲覧サイトとしても運用可能。',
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
      '**カードの視認性について**\n\nカードの背景色を変えても本文ボックスは固定の高コントラスト配色を保つため、Markdown の見出しや強調が読みにくくなりにくい。',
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
