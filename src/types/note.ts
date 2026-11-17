/** メインカラムの表示レイアウト */
export type LayoutMode = 'masonry' | 'single'

/** 付箋カードの背景色識別子 */
export type NoteColor =
  | 'default'
  | 'red'
  | 'amber'
  | 'green'
  | 'blue'
  | 'purple'
  | 'gray'

/** タグマスタ */
export interface Tag {
  id: string
  user_id: string
  name: string
}

/** 付箋（ドメイン・UIで扱うタグ付きエンティティ） */
export interface Note {
  id: string
  user_id: string
  next_note_id: string | null
  title: string
  content: string
  color: NoteColor | null
  is_pinned: boolean
  created_at: string
  updated_at: string
  tags: Tag[]
}

/** サイドバー表示用の共起タグ集計結果 */
export interface TagFacet {
  tag: Tag
  count: number
}

/** 連結リスト（next_note_id）で繋がれた付箋列 */
export type NoteChain = Note[]

/** 2ホップ関連付箋の抽出結果 */
export interface RelatedNote {
  note: Note
  sharedTags: Tag[]
}

/** 付箋作成時の入力データ */
export interface CreateNoteInput {
  title?: string
  content: string
  color?: NoteColor | null
  is_pinned?: boolean
  next_note_id?: string | null
  tagNames?: string[]
}

/** 付箋更新時の入力データ */
export interface UpdateNoteInput {
  title?: string
  content?: string
  color?: NoteColor | null
  is_pinned?: boolean
  next_note_id?: string | null
  tagNames?: string[]
}
