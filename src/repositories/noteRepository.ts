import type {
  CreateNoteInput,
  Deck,
  Note,
  NoteColor,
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

  /** デッキ一覧を取得する */
  getDecks(): Promise<Deck[]>

  /** デッキ一覧を保存する */
  saveDecks(decks: Deck[]): Promise<Deck[]>

  /** 指定タグを全付箋およびタグ設定から削除する */
  deleteTags(tagNames: string[]): Promise<void>

  /** 指定タグの名称を変更する（変更先が既存別タグと正規化名で一致する場合は統合する） */
  renameTag(oldName: string, newName: string): Promise<void>

  /** 新規付箋を作成する */
  createNote(input: CreateNoteInput): Promise<Note>

  /** 既存付箋を更新する */
  updateNote(id: string, input: UpdateNoteInput): Promise<Note>

  /** 付箋を削除する */
  deleteNote(id: string): Promise<void>

  /** 複数付箋へタグを一括付与する */
  bulkAddTag(noteIds: string[], tagName: string): Promise<void>

  /** 複数付箋からタグを一括解除する */
  bulkRemoveTag(noteIds: string[], tagName: string): Promise<void>

  /** 複数付箋の色を一括変更する */
  bulkUpdateColor(noteIds: string[], color: NoteColor): Promise<void>

  /** 複数付箋のピン留め状態を一括変更する */
  bulkUpdatePinned(noteIds: string[], isPinned: boolean): Promise<void>

  /** 複数付箋を一括削除し、残存ノートのリンク整合性を保つ */
  bulkDeleteNotes(noteIds: string[]): Promise<void>

  /** 付箋の並び順（sort_order / pinned_sort_order）を一括更新する */
  updateNoteOrders(
    updates: Array<{
      id: string
      sort_order?: number
      pinned_sort_order?: number
    }>,
  ): Promise<void>

  /** 付箋添付画像の Blob を取得する（BYOS 時は必要に応じてリモートからフェッチ） */
  getImageBlob(imageId: string): Promise<Blob | null>

  /** 削除直前のノート・タグ設定・画像スナップショットを復元する（Undo 用） */
  restoreSnapshot(snapshot: {
    notes: Note[]
    tagConfigs: TagConfig[]
    decks?: Deck[]
    images?: Array<{ id: string; blob: Blob }>
  }): Promise<void>

  /** 既存データ読込時の自動修復で発生した警告メッセージを取り出してクリアする */
  consumeRepairWarnings?(): string[]
}
