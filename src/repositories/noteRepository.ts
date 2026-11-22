import type {
  CreateNoteInput,
  Note,
  Tag,
  TagConfig,
  UpdateNoteInput,
} from '../types'

/**
 * 付箋・タグのデータ永続化を抽象化するリポジトリインターフェース。
 * LocalStorage実装やSupabase実装などへ差し替え可能にする。
 */
export interface NoteRepository {
  /** ユーザーの全付箋（タグ付き）を取得する */
  getAllNotes(): Promise<Note[]>

  /** ユーザーの全タグを取得する */
  getAllTags(): Promise<Tag[]>

  /** タグ設定（ピン留め・並び順）を取得する */
  getTagConfigs(): Promise<TagConfig[]>

  /** タグ設定（ピン留め・並び順）を保存する */
  saveTagConfigs(configs: TagConfig[]): Promise<TagConfig[]>

  /** 指定タグを全付箋およびタグ設定から削除する */
  deleteTags(tagNames: string[]): Promise<void>

  /** 新規付箋を作成する */
  createNote(input: CreateNoteInput): Promise<Note>

  /** 既存付箋を更新する */
  updateNote(id: string, input: UpdateNoteInput): Promise<Note>

  /** 付箋を削除する */
  deleteNote(id: string): Promise<void>
}
