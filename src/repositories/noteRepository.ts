import type { CreateNoteInput, Note, Tag, UpdateNoteInput } from '../types'

/**
 * 付箋・タグのデータ永続化を抽象化するリポジトリインターフェース。
 * LocalStorage実装やSupabase実装などへ差し替え可能にする。
 */
export interface NoteRepository {
  /** ユーザーの全付箋（タグ付き）を取得する */
  getAllNotes(): Promise<Note[]>

  /** ユーザーの全タグを取得する */
  getAllTags(): Promise<Tag[]>

  /** 新規付箋を作成する */
  createNote(input: CreateNoteInput): Promise<Note>

  /** 既存付箋を更新する */
  updateNote(id: string, input: UpdateNoteInput): Promise<Note>

  /** 付箋を削除する */
  deleteNote(id: string): Promise<void>
}
