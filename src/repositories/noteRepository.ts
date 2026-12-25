import type {
  CreateNoteInput,
  Deck,
  Note,
  NoteColor,
  Tag,
  UpdateNoteInput,
} from '../types'

/** 同期・リビジョン管理の結果 */
export type TransactionResult =
  | {
      status: 'committed'
      notes: Note[]
      tags: Tag[]
      decks?: Deck[]
      revision: string | null
    }
  | {
      status: 'conflict'
      remoteNotes: Note[]
      remoteTags: Tag[]
      remoteDecks?: Deck[]
      remoteRevision: string | null
    }

/** リモート同期・破棄取得の結果 */
export interface SyncResult {
  updated: boolean
  notes: Note[]
  tags: Tag[]
  decks?: Deck[]
  revision: string | null
  hasPendingChanges: boolean
}

/**
 * 付箋・タグのデータ永続化を抽象化するリポジトリインターフェース。
 * LocalStorage実装やSupabase実装などへ差し替え可能にする。
 */
export interface NoteRepository {
  /** ユーザーの全付箋（タグ付き）を取得する */
  getAllNotes(): Promise<Note[]>

  /** ユーザーの全タグを取得する */
  getAllTags(): Promise<Tag[]>

  /** デッキ一覧を取得する */
  getDecks(): Promise<Deck[]>

  /** デッキ一覧を保存する */
  saveDecks(decks: Deck[]): Promise<Deck[]>

  /** 指定タグを全付箋から削除する */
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

  /** 削除直前のノート・画像スナップショットを復元する（Undo 用） */
  restoreSnapshot(snapshot: {
    notes: Note[]
    decks?: Deck[]
    images?: Array<{ id: string; blob: Blob }>
  }): Promise<void>

  /** 既存データ読込時の自動修復で発生した警告メッセージを取り出してクリアする */
  consumeRepairWarnings?(): string[]
}

/**
 * 同期・リビジョン管理・トランザクション操作を備えた NoteRepository 契約。
 */
export interface SyncableNoteRepository extends NoteRepository {
  getRevision(): string | null
  hasPendingChanges(): boolean
  markPendingChanges(): void
  syncFromRemote(force?: boolean): Promise<SyncResult>
  checkRemoteUpdate(): Promise<boolean>
  discardPendingChanges(): Promise<SyncResult>
  pushPendingChanges(options?: {
    forceOverwrite?: boolean
    commitMessage?: string
  }): Promise<TransactionResult>
  acceptRemoteSnapshot(
    remoteNotes: Note[],
    remoteRevision: string | null,
    remoteDecks?: Deck[],
  ): Promise<void>
  commitCreateNote(
    input: CreateNoteInput,
    baseRevision?: string | null,
    options?: { forceOverwrite?: boolean },
  ): Promise<{ result: TransactionResult; createdId: string }>
  commitCreateLinkedNote(
    parentId: string,
    input: CreateNoteInput,
    baseRevision?: string | null,
    options?: { forceOverwrite?: boolean },
  ): Promise<{ result: TransactionResult; createdId: string }>
  commitUpdateNote(
    id: string,
    input: UpdateNoteInput,
    baseRevision?: string | null,
    options?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult>
  commitDeleteNote(
    id: string,
    baseRevision?: string | null,
    options?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult>
}

/**
 * 親ノードへの連結付きノート作成を単一操作で提供する NoteRepository 契約。
 */
export interface LinkedNoteCreatableRepository extends NoteRepository {
  createLinkedNote(parentId: string, input: CreateNoteInput): Promise<Note>
}

const SYNCABLE_REPOSITORY_METHODS = [
  'getRevision',
  'hasPendingChanges',
  'markPendingChanges',
  'syncFromRemote',
  'checkRemoteUpdate',
  'discardPendingChanges',
  'pushPendingChanges',
  'acceptRemoteSnapshot',
  'commitCreateNote',
  'commitCreateLinkedNote',
  'commitUpdateNote',
  'commitDeleteNote',
] as const

/** リポジトリが同期・トランザクション契約を満たすか判定する型ガード */
export function isSyncableNoteRepository(
  repo: NoteRepository,
): repo is SyncableNoteRepository {
  const candidate = repo as unknown as Record<string, unknown>
  return SYNCABLE_REPOSITORY_METHODS.every(
    (name) => typeof candidate[name] === 'function',
  )
}

/** リポジトリが createLinkedNote 契約を満たすか判定する型ガード */
export function hasCreateLinkedNote(
  repo: NoteRepository,
): repo is LinkedNoteCreatableRepository {
  const candidate = repo as unknown as Record<string, unknown>
  return typeof candidate.createLinkedNote === 'function'
}
