/** 付箋本文の最大文字数（レンダリング後の可視テキスト、Unicode コードポイント数） */
export const MAX_NOTE_CONTENT_LENGTH = 256

/** 付箋本文の生テキスト物理上限文字数（Unicode コードポイント数） */
export const MAX_NOTE_RAW_LENGTH = MAX_NOTE_CONTENT_LENGTH * 8

/** メインカラムの表示レイアウト */
export type LayoutMode = 'masonry' | 'single'

/** 付箋一覧のソート基準 */
export type NoteSortBy =
  | 'updated_at_desc'
  | 'updated_at_asc'
  | 'created_at_desc'
  | 'created_at_asc'
  | 'custom'

/** 添付画像の有無フィルタ */
/**
 * 画像有無フィルタ種別。
 * `'without_image'` は旧形式互換のために残しており、新規保存時は `excludedMediaFilter: 'with_image'` へ正規化する。
 */
export type MediaFilter = 'with_image' | 'without_image'

/** 付箋カードの背景色識別子 */
export type NoteColor =
  'default' | 'red' | 'amber' | 'green' | 'blue' | 'purple' | 'gray'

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
  next_note_ids: string[]
  content: string
  color: NoteColor | null
  is_pinned: boolean
  sort_order?: number
  pinned_sort_order?: number
  image_id?: string | null
  created_at: string
  updated_at: string
  tags: Tag[]
}

/** タグ設定（ワークスペースデータの tag_configs に保存） */
export interface TagConfig {
  name: string
  is_pinned: boolean
  sort_order?: number
}

/** サイドバー表示用の共起タグ集計結果 */
export interface TagFacet {
  tag: Tag
  count: number
  isPinned: boolean
  sortOrder?: number
}

/** 連結リスト／DAGで繋がれた付箋群（先頭要素がヘッド） */
export type NoteChain = Note[]

/** 2ホップ関連付箋の抽出結果 */
export interface RelatedNote {
  note: Note
  sharedTags: Tag[]
}

/** 付箋作成時の入力データ */
export interface CreateNoteInput {
  content: string
  color?: NoteColor | null
  is_pinned?: boolean
  next_note_ids?: string[]
  tagNames?: string[]
  image_id?: string | null
}

/** 付箋更新時の入力データ */
export interface UpdateNoteInput {
  content?: string
  color?: NoteColor | null
  is_pinned?: boolean
  next_note_ids?: string[]
  tagNames?: string[]
  image_id?: string | null
}

/** デッキ（保存済み検索条件）の条件定義 */
export interface DeckConditions {
  /** 含むタグ名一覧（AND条件） */
  includedTagNames: string[]
  /** 除外するタグ名一覧（NOT条件） */
  excludedTagNames: string[]
  /** タグなし付箋のみを抽出するか */
  untaggedOnly: boolean
  /** タグなし付箋を除外するか */
  excludeUntagged?: boolean
  /** ピン留め付箋のみを抽出するか */
  pinnedOnly?: boolean
  /** ピン留め付箋を除外するか */
  excludePinned?: boolean
  /** 連結カードのみを抽出するか */
  chainedOnly?: boolean
  /** 連結カードを除外するか */
  excludeChained?: boolean
  /** 検索キーワード */
  searchQuery: string
  /** 添付画像の有無フィルタ（含む） */
  mediaFilter?: MediaFilter | null
  /** 添付画像の有無フィルタ（除外） */
  excludedMediaFilter?: MediaFilter | null
  /** 付箋カラーフィルタ（含む：OR条件） */
  selectedColors?: NoteColor[]
  /** 付箋カラーフィルタ（除外：NOT条件） */
  excludedColors?: NoteColor[]
  /** 条件に含める他デッキID一覧（AND条件） */
  includedDeckIds?: string[]
  /** 条件から除外する他デッキID一覧（NOT条件） */
  excludedDeckIds?: string[]
}

/** デッキ（検索・ファセット条件の保存単位） */
export interface Deck {
  id: string
  name: string
  sort_order?: number
  conditions: DeckConditions
}
