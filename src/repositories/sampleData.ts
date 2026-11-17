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
    next_note_id: null,
    title: 'fragmenta の基本概念',
    content:
      'フォルダによる単一階層を持たず、**多対多のタグ**と**カードの連結**で知識の断片を整理するナレッジベース。\n\n- 1枚の付箋は短い単位で独立させる\n- 必要なときだけタグで絞り込んで俯瞰する',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-10T09:00:00.000Z',
    updated_at: '2026-11-16T18:00:00.000Z',
    tags: [tagById('tag-guide'), tagById('tag-design')],
  },
  {
    id: 'note-guide-1',
    user_id: LOCAL_USER_ID,
    next_note_id: 'note-guide-2',
    title: '使い方 1：タグで絞り込む',
    content:
      '左サイドバーのタグを選ぶと、**現在表示中の付箋に共起するタグだけ**が動的に残る。パンくずリストから途中の階層へ戻ることもできる。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:00:00.000Z',
    updated_at: '2026-11-15T12:00:00.000Z',
    tags: [tagById('tag-guide'), tagById('tag-ui')],
  },
  {
    id: 'note-guide-2',
    user_id: LOCAL_USER_ID,
    next_note_id: 'note-guide-3',
    title: '使い方 2：文脈を連結する',
    content:
      '付箋の詳細モーダルから**「続きの付箋」**を設定すると、連続したカード列としてまとまる。一覧では先頭カードのみが表示され、ホバーで展開できる。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:30:00.000Z',
    updated_at: '2026-11-15T14:00:00.000Z',
    tags: [tagById('tag-guide'), tagById('tag-design')],
  },
  {
    id: 'note-guide-3',
    user_id: LOCAL_USER_ID,
    next_note_id: null,
    title: '使い方 3：関連から見つける',
    content:
      '詳細モーダルの下部には、共通のタグを持つ別付箋が自動で並ぶ。フォルダを掘り返さなくても、思考の繋がりを辿れる。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T11:00:00.000Z',
    updated_at: '2026-11-15T15:00:00.000Z',
    tags: [tagById('tag-guide'), tagById('tag-idea')],
  },
  {
    id: 'note-info-arch',
    user_id: LOCAL_USER_ID,
    next_note_id: null,
    title: '情報整理のメモ：分類より再発見性',
    content:
      '最初から完璧なディレクトリ構造を作ろうとすると、記録すること自体が重くなる。\n\n> 「どこに置くか」ではなく「どう引き出せるか」を優先する',
    color: 'red',
    is_pinned: true,
    created_at: '2026-11-12T08:00:00.000Z',
    updated_at: '2026-11-16T10:00:00.000Z',
    tags: [tagById('tag-reading'), tagById('tag-design'), tagById('tag-ui')],
  },
  {
    id: 'note-portability',
    user_id: LOCAL_USER_ID,
    next_note_id: null,
    title: 'データ可搬性と外部連携',
    content:
      '左下のエクスポートから、YAML Frontmatter 付き Markdown（ZIP）または JSON として全データをいつでも持ち出せる。GitLab 連携を使えば公開閲覧用サイトとしても運用可能。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-13T09:00:00.000Z',
    updated_at: '2026-11-14T11:00:00.000Z',
    tags: [tagById('tag-ops'), tagById('tag-design'), tagById('tag-research')],
  },
  {
    id: 'note-contrast',
    user_id: LOCAL_USER_ID,
    next_note_id: null,
    title: 'カードの視認性について',
    content:
      'カードの背景色を変えても本文ボックスは固定の高コントラスト配色を保つため、長文や Markdown の見出しが読みにくくなりにくい。',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-14T13:00:00.000Z',
    updated_at: '2026-11-14T16:00:00.000Z',
    tags: [tagById('tag-ui'), tagById('tag-research')],
  },
  {
    id: 'note-untagged-idea',
    user_id: LOCAL_USER_ID,
    next_note_id: null,
    title: 'メモの断片（未分類）',
    content:
      'あとで整理したいリンクや思いつきは、まずタグなしで置いておき、サイドバーの「未分類」からまとめて見直す。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-16T20:00:00.000Z',
    updated_at: '2026-11-16T20:00:00.000Z',
    tags: [],
  },
]
