import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Edit3,
  Eye,
  ImagePlus,
  Link2,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Tag as TagIcon,
  Trash2,
  X,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  countNoteChars,
  findRelatedNotes,
  getExcludedNextNoteIds,
  getNoteSummary,
  processImageToWebp,
  sliceNoteChars,
} from '../../domain'
import { useNoteImage } from '../../hooks'
import type { TransactionResult } from '../../repositories'
import type { ImageStore } from '../../storage/imageStore'
import {
  MAX_NOTE_CONTENT_LENGTH,
  type CreateNoteInput,
  type Note,
  type NoteColor,
  type Tag,
  type UpdateNoteInput,
} from '../../types'
import { NOTE_COLORS, getNoteColorClass } from '../noteColors'

type PendingAction =
  | { type: 'close' }
  | { type: 'select'; note: Note }
  | { type: 'createNext'; parentNote: Note }
  | { type: 'create' }
  | { type: 'delete' }

interface ConflictState {
  remoteNotes: Note[]
  remoteTags: Tag[]
  remoteRevision: string | null
  pendingAction: PendingAction
}

interface NoteDetailModalProps {
  /** null の場合は新規作成モード、Note が渡された場合は編集モード */
  note: Note | null
  /** 「次のノートを作成する」から遷移した場合の親ノート */
  parentNote?: Note | null
  defaultTags?: Tag[]
  allNotes: Note[]
  allTags: Tag[]
  currentRevision: string | null
  imageStore: ImageStore
  loadImageBlob: (imageId: string) => Promise<Blob | null>
  onClose: () => void
  onSelectNote: (note: Note) => void
  onStartCreateLinkedNote: (parentNote: Note) => void
  onCommitCreate: (
    input: CreateNoteInput,
    baseRevision: string | null,
    options?: { forceOverwrite?: boolean },
  ) => Promise<TransactionResult>
  onCommitCreateLinked: (
    parentId: string,
    input: CreateNoteInput,
    baseRevision: string | null,
    options?: { forceOverwrite?: boolean },
  ) => Promise<TransactionResult>
  onCommitUpdate: (
    id: string,
    input: UpdateNoteInput,
    baseRevision: string | null,
    options?: { forceOverwrite?: boolean },
  ) => Promise<TransactionResult>
  onCommitDelete: (
    id: string,
    baseRevision: string | null,
    options?: { forceOverwrite?: boolean },
  ) => Promise<TransactionResult>
  onAcceptRemoteConflict: (
    remoteNotes: Note[],
    remoteTags: Tag[],
    remoteRevision: string | null,
  ) => Promise<void>
}

export function NoteDetailModal({
  note,
  parentNote = null,
  defaultTags = [],
  allNotes,
  allTags,
  currentRevision,
  imageStore,
  loadImageBlob,
  onClose,
  onSelectNote,
  onStartCreateLinkedNote,
  onCommitCreate,
  onCommitCreateLinked,
  onCommitUpdate,
  onCommitDelete,
  onAcceptRemoteConflict,
}: NoteDetailModalProps) {
  const isCreateMode = note === null

  const initialTags = useMemo(() => {
    if (note) return note.tags.map((t) => t.name)
    if (parentNote) return parentNote.tags.map((t) => t.name)
    return defaultTags.map((t) => t.name)
  }, [note, parentNote, defaultTags])

  const [content, setContent] = useState(note?.content ?? '')
  const [color, setColor] = useState<NoteColor>(note?.color ?? 'default')
  const [isPinned, setIsPinned] = useState(note?.is_pinned ?? false)
  const [nextNoteIds, setNextNoteIds] = useState<string[]>(
    note?.next_note_ids ?? [],
  )
  const [tagNames, setTagNames] = useState<string[]>(initialTags)
  const [imageId, setImageId] = useState<string | null>(note?.image_id ?? null)
  const [baseRevision, setBaseRevision] = useState<string | null>(
    currentRevision,
  )

  const [isEditingBody, setIsEditingBody] = useState(isCreateMode)
  const [tagInput, setTagInput] = useState('')
  const [nextSearch, setNextSearch] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [isProcessingImage, setIsProcessingImage] = useState(false)
  const [imageError, setImageError] = useState<string | null>(null)
  const [isDraggingImage, setIsDraggingImage] = useState(false)
  const [txError, setTxError] = useState<string | null>(null)
  const [conflictState, setConflictState] = useState<ConflictState | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewUrl = useNoteImage(imageId, loadImageBlob)

  // 表示対象付箋（または新規作成モード・親ノート）が切り替わった際にフォーム状態と baseRevision を同期
  useEffect(() => {
    if (note) {
      setContent(note.content)
      setColor(note.color ?? 'default')
      setIsPinned(note.is_pinned)
      setNextNoteIds(note.next_note_ids)
      setTagNames(note.tags.map((t) => t.name))
      setImageId(note.image_id ?? null)
      setIsEditingBody(false)
    } else {
      setContent('')
      setColor(parentNote?.color ?? 'default')
      setIsPinned(false)
      setNextNoteIds([])
      setTagNames(
        parentNote
          ? parentNote.tags.map((t) => t.name)
          : defaultTags.map((t) => t.name),
      )
      setImageId(null)
      setIsEditingBody(true)
    }
    setBaseRevision(currentRevision)
    setTagInput('')
    setNextSearch('')
    setImageError(null)
    setTxError(null)
    setConflictState(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [note?.id, isCreateMode, parentNote?.id])

  const charCount = useMemo(() => countNoteChars(content), [content])
  const isOverLimit = charCount > MAX_NOTE_CONTENT_LENGTH

  const isDirty = useMemo(() => {
    if (!note) return false
    const origColor = note.color ?? 'default'
    const origTags = note.tags.map((t) => t.name)
    const tagsChanged =
      origTags.length !== tagNames.length ||
      origTags.some((t, idx) => t !== tagNames[idx])
    const nextChanged =
      note.next_note_ids.length !== nextNoteIds.length ||
      note.next_note_ids.some((id, idx) => id !== nextNoteIds[idx])

    return (
      content !== note.content ||
      color !== origColor ||
      isPinned !== note.is_pinned ||
      (imageId ?? null) !== (note.image_id ?? null) ||
      nextChanged ||
      tagsChanged
    )
  }, [note, content, color, isPinned, imageId, nextNoteIds, tagNames])

  const runPendingAction = useCallback(
    async (action: PendingAction, forceOverwrite = false) => {
      setTxError(null)
      setConflictState(null)

      if (action.type === 'create') {
        const trimmed = content.trim()
        if (!trimmed && !imageId) {
          onClose()
          return
        }
        if (countNoteChars(trimmed) > MAX_NOTE_CONTENT_LENGTH) {
          setTxError(
            `本文は ${MAX_NOTE_CONTENT_LENGTH} 文字以内で入力してください`,
          )
          return
        }
        setIsSaving(true)
        try {
          const input: CreateNoteInput = {
            content: trimmed,
            color,
            is_pinned: isPinned,
            next_note_ids: nextNoteIds,
            tagNames,
            ...(imageId ? { image_id: imageId } : {}),
          }
          const result = parentNote
            ? await onCommitCreateLinked(parentNote.id, input, baseRevision, {
                forceOverwrite,
              })
            : await onCommitCreate(input, baseRevision, { forceOverwrite })

          if (result.status === 'conflict') {
            setConflictState({
              remoteNotes: result.remoteNotes,
              remoteTags: result.remoteTags,
              remoteRevision: result.remoteRevision,
              pendingAction: action,
            })
            return
          }
          onClose()
        } catch (e) {
          setTxError(
            e instanceof Error ? e.message : '付箋の作成に失敗しました',
          )
        } finally {
          setIsSaving(false)
        }
        return
      }

      if (action.type === 'delete') {
        if (!note) return
        setIsSaving(true)
        try {
          const result = await onCommitDelete(note.id, baseRevision, {
            forceOverwrite,
          })
          if (result.status === 'conflict') {
            setConflictState({
              remoteNotes: result.remoteNotes,
              remoteTags: result.remoteTags,
              remoteRevision: result.remoteRevision,
              pendingAction: action,
            })
            return
          }
          onClose()
        } catch (e) {
          setTxError(
            e instanceof Error ? e.message : '付箋の削除に失敗しました',
          )
        } finally {
          setIsSaving(false)
        }
        return
      }

      // close / select / createNext（編集モードの Dirty チェック＆保存）
      if (note && isDirty) {
        if (countNoteChars(content) > MAX_NOTE_CONTENT_LENGTH) {
          setTxError(
            `本文は ${MAX_NOTE_CONTENT_LENGTH} 文字以内で入力してください`,
          )
          return
        }
        setIsSaving(true)
        try {
          const result = await onCommitUpdate(
            note.id,
            {
              content,
              color,
              is_pinned: isPinned,
              next_note_ids: nextNoteIds,
              tagNames,
              image_id: imageId,
            },
            baseRevision,
            { forceOverwrite },
          )
          if (result.status === 'conflict') {
            setConflictState({
              remoteNotes: result.remoteNotes,
              remoteTags: result.remoteTags,
              remoteRevision: result.remoteRevision,
              pendingAction: action,
            })
            return
          }
          if (action.type === 'createNext') {
            const updatedParent =
              result.notes.find((n) => n.id === note.id) ?? action.parentNote
            onStartCreateLinkedNote(updatedParent)
            return
          }
        } catch (e) {
          setTxError(
            e instanceof Error ? e.message : '変更の保存に失敗しました',
          )
          return
        } finally {
          setIsSaving(false)
        }
      }

      if (action.type === 'close') {
        onClose()
      } else if (action.type === 'select') {
        onSelectNote(action.note)
      } else if (action.type === 'createNext') {
        onStartCreateLinkedNote(action.parentNote)
      }
    },
    [
      note,
      parentNote,
      isDirty,
      content,
      color,
      isPinned,
      nextNoteIds,
      tagNames,
      baseRevision,
      onClose,
      onSelectNote,
      onStartCreateLinkedNote,
      onCommitCreate,
      onCommitCreateLinked,
      onCommitUpdate,
      onCommitDelete,
    ],
  )

  const attemptClose = useCallback(() => {
    if (isSaving) return
    if (isCreateMode) {
      onClose()
      return
    }
    void runPendingAction({ type: 'close' })
  }, [isSaving, isCreateMode, onClose, runPendingAction])

  const attemptSelectNote = useCallback(
    (target: Note) => {
      if (isSaving) return
      void runPendingAction({ type: 'select', note: target })
    },
    [isSaving, runPendingAction],
  )

  const attemptCreateNextNote = useCallback(() => {
    if (isSaving || !note) return
    void runPendingAction({ type: 'createNext', parentNote: note })
  }, [isSaving, note, runPendingAction])

  // Escapeキーで閉じる
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        attemptClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [attemptClose])

  // 前後の連結付箋（編集モード時）
  const prevNotes = useMemo(
    () =>
      note
        ? allNotes.filter((n) => n.next_note_ids.includes(note.id))
        : [],
    [allNotes, note],
  )
  const nextNotes = useMemo(() => {
    const map = new Map(allNotes.map((n) => [n.id, n]))
    return nextNoteIds
      .map((id) => map.get(id))
      .filter((n): n is Note => n !== undefined)
  }, [allNotes, nextNoteIds])

  // リンク追加候補（循環参照・既にリンク済みを除外）
  const excludedNextIds = useMemo(
    () => (note ? getExcludedNextNoteIds(note.id, allNotes) : new Set<string>()),
    [note, allNotes],
  )

  const nextCandidates = useMemo(() => {
    const selectedSet = new Set(nextNoteIds)
    const q = nextSearch.trim().toLowerCase()
    return allNotes.filter((n) => {
      if (excludedNextIds.has(n.id) || selectedSet.has(n.id)) return false
      if (!q) return true
      return n.content.toLowerCase().includes(q)
    })
  }, [allNotes, excludedNextIds, nextNoteIds, nextSearch])

  // 2ホップ関連付箋（編集モード時・最大10件）
  const relatedNotes = useMemo(
    () => (note ? findRelatedNotes(note, allNotes, 10) : []),
    [note, allNotes],
  )

  // タグオートコンプリート候補
  const tagSuggestions = useMemo(() => {
    const q = tagInput.trim().toLowerCase()
    if (!q) return []
    return allTags.filter(
      (t) =>
        t.name.toLowerCase().includes(q) &&
        !tagNames.some((n) => n.toLowerCase() === t.name.toLowerCase()),
    )
  }, [allTags, tagInput, tagNames])

  const handleContentChange = (value: string) => {
    setContent(sliceNoteChars(value, MAX_NOTE_CONTENT_LENGTH))
  }

  const handleTogglePin = () => {
    setIsPinned((prev) => !prev)
  }

  const handleColorChange = (newColor: NoteColor) => {
    setColor(newColor)
  }

  const handleAddTag = (rawName: string) => {
    const trimmed = rawName.trim()
    if (!trimmed) return
    if (tagNames.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setTagInput('')
      return
    }
    setTagNames((prev) => [...prev, trimmed])
    setTagInput('')
  }

  const handleRemoveTag = (name: string) => {
    setTagNames((prev) => prev.filter((t) => t !== name))
  }

  const handleAttachImageFile = useCallback(
    async (file: File) => {
      if (isProcessingImage) return
      setImageError(null)
      setIsProcessingImage(true)
      try {
        const webpBlob = await processImageToWebp(file)
        const newId = crypto.randomUUID()
        await imageStore.save(newId, webpBlob)
        setImageId(newId)
      } catch (e) {
        setImageError(
          e instanceof Error ? e.message : '画像の添付に失敗しました',
        )
      } finally {
        setIsProcessingImage(false)
      }
    },
    [imageStore, isProcessingImage],
  )

  const handlePasteInModal = (e: React.ClipboardEvent) => {
    const files = e.clipboardData?.files
    if (files && files.length > 0) {
      const file = files[0]
      if (file.type.startsWith('image/') || file.name.toLowerCase().endsWith('.svg')) {
        e.preventDefault()
        void handleAttachImageFile(file)
      }
    }
  }

  const handleAddNextNote = (nextId: string) => {
    if (!nextId || nextNoteIds.includes(nextId)) return
    setNextNoteIds((prev) => [...prev, nextId])
  }

  const handleRemoveNextNote = (nextId: string) => {
    setNextNoteIds((prev) => prev.filter((id) => id !== nextId))
  }

  const handleCreateSubmit = () => {
    if (isSaving) return
    void runPendingAction({ type: 'create' })
  }

  const handleDelete = () => {
    if (!note || isSaving) return
    void runPendingAction({ type: 'delete' })
  }

  const handleResolveAcceptRemote = async () => {
    if (!conflictState) return
    setIsSaving(true)
    setTxError(null)
    try {
      const { remoteNotes, remoteTags, remoteRevision } = conflictState
      await onAcceptRemoteConflict(remoteNotes, remoteTags, remoteRevision)
      setConflictState(null)
      setBaseRevision(remoteRevision)

      if (note) {
        const refreshed = remoteNotes.find((n) => n.id === note.id)
        if (!refreshed) {
          onClose()
          return
        }
        setContent(refreshed.content)
        setColor(refreshed.color ?? 'default')
        setIsPinned(refreshed.is_pinned)
        setNextNoteIds(refreshed.next_note_ids)
        setTagNames(refreshed.tags.map((t) => t.name))
      }
    } catch (e) {
      setTxError(
        e instanceof Error ? e.message : '最新データの反映に失敗しました',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleResolveForceOverwrite = () => {
    if (!conflictState || isSaving) return
    void runPendingAction(conflictState.pendingAction, true)
  }

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 p-2 backdrop-blur-[1px] sm:p-6"
      onClick={attemptClose}
    >
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col items-center justify-center gap-4 py-2">
        {/* モーダル本体 */}
        <div
          className={`flex w-full flex-col overflow-hidden rounded-2xl border shadow-2xl ${getNoteColorClass(
            color,
          )}`}
          onClick={(e) => e.stopPropagation()}
          onPaste={handlePasteInModal}
        >
          {/* ヘッダー */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-3 sm:px-5 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePin}
                title={isPinned ? 'ピン留め解除' : 'ピン留め'}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  isPinned
                    ? 'bg-[#fdf4df] text-[#986801] dark:bg-[#4a3e28] dark:text-[#e5c07b]'
                    : 'text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10'
                }`}
              >
                <Pin
                  className={`h-3.5 w-3.5 ${
                    isPinned ? 'fill-[#c18401] dark:fill-[#e5c07b]' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>{isPinned ? 'ピン留め中' : 'ピン留め'}</span>
              </button>

              {/* 背景色パレット */}
              <div className="ml-1 flex items-center gap-1.5 sm:ml-2">
                {NOTE_COLORS.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleColorChange(c.id)}
                    title={c.label}
                    className={`h-5 w-5 rounded-full border transition-transform ${c.swatchClass} ${
                      color === c.id
                        ? 'scale-110 ring-2 ring-[#4078f2] dark:ring-[#61afef]'
                        : ''
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isSaving && (
                <span className="inline-flex items-center gap-1 text-xs text-[#696c77] dark:text-[#7f848e]">
                  <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                  同期中...
                </span>
              )}
              {!isCreateMode && isDirty && !isSaving && (
                <button
                  type="button"
                  onClick={attemptClose}
                  className="rounded-lg bg-[#4078f2] px-2.5 py-1 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
                >
                  保存して閉じる
                </button>
              )}
              {!isCreateMode && (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleDelete}
                  title="付箋を削除"
                  aria-label="付箋を削除"
                  className="rounded-lg p-1.5 text-[#696c77] transition-colors hover:bg-rose-500/15 hover:text-rose-600 disabled:opacity-45 dark:text-[#9da5b4] dark:hover:text-[#e06c75]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                disabled={isSaving}
                onClick={attemptClose}
                title="閉じる"
                aria-label="閉じる"
                className="rounded-lg p-1.5 text-[#696c77] transition-colors hover:bg-black/8 hover:text-[#383a42] disabled:opacity-45 dark:text-[#9da5b4] dark:hover:bg-white/10 dark:hover:text-[#d7dae0]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* 連続作成時の親ノート案内 */}
          {isCreateMode && parentNote && (
            <div className="border-b border-[#c18401]/30 bg-[#fdf4df]/70 px-4 py-2 text-xs text-[#986801] sm:px-6 dark:border-[#e5c07b]/25 dark:bg-[#3b3325]/70 dark:text-[#e5c07b]">
              <span className="font-medium">連結先として作成: </span>
              <span>
                「{getNoteSummary(parentNote.content, 30) || parentNote.id}」
              </span>
            </div>
          )}

          {/* 競合・同期エラー通知バナー */}
          {conflictState && (
            <div className="border-b border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900 sm:px-6 dark:border-[#6e5a33] dark:bg-[#3b3325] dark:text-[#e5c07b]">
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    他の端末やブラウザでデータが更新されています
                  </p>
                  <p className="mt-0.5 opacity-90">
                    最新のデータを読み込んで編集内容を破棄するか、この編集内容で上書きするかを選択してください。
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleResolveAcceptRemote()}
                      className="rounded-md border border-amber-400 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-[#e5c07b]/50 dark:bg-[#21252b] dark:text-[#e5c07b] dark:hover:bg-[#2c313c]"
                    >
                      最新を読み込む（編集を破棄）
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleResolveForceOverwrite}
                      className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-50 dark:bg-[#e5c07b] dark:text-[#21252b] dark:hover:bg-[#ebd09a]"
                    >
                      この内容で上書きする
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {txError && (
            <div className="border-b border-rose-300 bg-rose-50 px-4 py-2.5 text-xs text-rose-800 sm:px-6 dark:border-[#6e424a] dark:bg-[#3f292e] dark:text-[#e06c75]">
              <div className="flex items-center justify-between gap-2">
                <span>{txError}</span>
                <button
                  type="button"
                  onClick={() => setTxError(null)}
                  className="rounded px-1.5 py-0.5 font-medium hover:bg-black/8 dark:hover:bg-white/10"
                >
                  閉じる
                </button>
              </div>
            </div>
          )}

          {/* ボディ＋メタデータ */}
          <div className="px-4 py-4 sm:px-6 sm:py-5">
            {/* 本文（閲覧モード / 編集モード切替） */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-[#696c77] dark:text-[#7f848e]">
                    本文（Markdown）
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      isOverLimit
                        ? 'text-rose-600 dark:text-[#e06c75]'
                        : 'text-[#a0a1a7] dark:text-[#5c6370]'
                    }`}
                  >
                    {charCount} / {MAX_NOTE_CONTENT_LENGTH}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditingBody((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10"
                >
                  {isEditingBody ? (
                    <>
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      プレビュー
                    </>
                  ) : (
                    <>
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      編集
                    </>
                  )}
                </button>
              </div>

              {isEditingBody ? (
                <textarea
                  value={content}
                  onChange={(e) => handleContentChange(e.target.value)}
                  rows={6}
                  autoFocus={isCreateMode}
                  placeholder="Markdown で本文を入力（200文字以内）..."
                  className="w-full resize-y rounded-xl border border-[#dbdbdc] bg-white/90 p-3 text-sm leading-relaxed text-[#383a42] placeholder:text-[#a0a1a7] focus:border-[#4078f2] focus:ring-2 focus:ring-[#4078f2]/20 focus:outline-none dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:placeholder:text-[#5c6370] dark:focus:border-[#61afef] dark:focus:ring-[#61afef]/20"
                />
              ) : (
                <div
                  onClick={() => setIsEditingBody(true)}
                  title="クリックして編集"
                  className="markdown-body min-h-[100px] cursor-text rounded-xl border border-black/8 bg-white/90 p-3.5 text-[#383a42] transition-colors hover:border-black/20 dark:border-white/10 dark:bg-[#21252b] dark:text-[#abb2bf] dark:hover:border-white/20"
                >
                  {content ? (
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {content}
                    </ReactMarkdown>
                  ) : (
                    <span className="text-sm text-[#a0a1a7] dark:text-[#5c6370]">
                      本文なし（クリックして入力）
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* メタデータ設定領域 */}
            <div className="mt-5 space-y-4 border-t border-black/10 pt-4 dark:border-white/10">
              {/* タグ編集 */}
              <div>
                <div className="mb-1.5 text-xs font-semibold text-[#696c77] dark:text-[#9da5b4]">
                  タグ
                </div>
                <div className="space-y-2">
                  {/* 1段目: タグ入力欄 */}
                  <div className="relative w-full sm:w-56">
                    <div className="flex items-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-white/80 px-2.5 py-1.5 dark:border-[#3e4451] dark:bg-[#21252b]/80">
                      <TagIcon className="h-3.5 w-3.5 shrink-0 text-[#a0a1a7] dark:text-[#5c6370]" aria-hidden="true" />
                      <input
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (
                            e.key === 'Enter' &&
                            !e.nativeEvent.isComposing &&
                            e.keyCode !== 229
                          ) {
                            e.preventDefault()
                            handleAddTag(tagInput)
                          }
                        }}
                        placeholder="タグを追加..."
                        className="w-full bg-transparent text-xs text-[#383a42] placeholder:text-[#a0a1a7] focus:outline-none dark:text-[#abb2bf] dark:placeholder:text-[#5c6370]"
                      />
                    </div>
                    {tagSuggestions.length > 0 && (
                      <div className="absolute top-full left-0 z-10 mt-1 max-h-40 w-full overflow-y-auto rounded-lg border border-[#dbdbdc] bg-white py-1 shadow-lg dark:border-[#3e4451] dark:bg-[#21252b]">
                        {tagSuggestions.map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => handleAddTag(s.name)}
                            className="block w-full px-3 py-1 text-left text-xs text-[#383a42] hover:bg-[#e2e8f8] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                          >
                            {s.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 2段目: 確定済みタグ一覧 */}
                  {tagNames.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {tagNames.map((name) => (
                        <span
                          key={name}
                          className="inline-flex items-center gap-1 rounded-full bg-black/8 px-2.5 py-0.5 text-xs font-medium text-[#383a42] dark:bg-white/10 dark:text-[#abb2bf]"
                        >
                          {name}
                          <button
                            type="button"
                            onClick={() => handleRemoveTag(name)}
                            aria-label={`${name}を削除`}
                            className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* 画像添付（最大1枚） */}
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#696c77] dark:text-[#9da5b4]">
                    添付画像（1枚まで）
                  </span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        void handleAttachImageFile(file)
                      }
                      e.target.value = ''
                    }}
                  />
                </div>

                {imageError && (
                  <div className="mb-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs text-rose-700 dark:border-[#6e424a] dark:bg-[#3f292e] dark:text-[#e06c75]">
                    {imageError}
                  </div>
                )}

                {imageId ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
                    <div className="relative h-36 w-full overflow-hidden rounded-xl border border-[#dbdbdc] bg-black/5 sm:w-56 dark:border-[#3e4451] dark:bg-black/20">
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt="添付画像プレビュー"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-[#696c77] dark:text-[#7f848e]">
                          読み込み中...
                        </div>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={isProcessingImage || isSaving}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#dbdbdc] bg-white/80 px-2.5 py-1.5 text-xs font-medium text-[#383a42] hover:bg-black/5 disabled:opacity-50 dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                      >
                        <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>差し替え</span>
                      </button>
                      <button
                        type="button"
                        disabled={isProcessingImage || isSaving}
                        onClick={() => setImageId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 disabled:opacity-50 dark:border-[#6e424a] dark:bg-[#3f292e] dark:text-[#e06c75]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>画像を削除</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onDragOver={(e) => {
                      e.preventDefault()
                      setIsDraggingImage(true)
                    }}
                    onDragLeave={() => setIsDraggingImage(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setIsDraggingImage(false)
                      const file = e.dataTransfer.files?.[0]
                      if (file) {
                        void handleAttachImageFile(file)
                      }
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-center transition-colors ${
                      isDraggingImage
                        ? 'border-[#4078f2] bg-[#4078f2]/8 dark:border-[#61afef] dark:bg-[#61afef]/10'
                        : 'border-[#c8c8cc] bg-white/50 dark:border-[#3e4451] dark:bg-[#21252b]/50'
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isProcessingImage || isSaving}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-white px-3 py-1.5 text-xs font-medium text-[#383a42] shadow-2xs hover:bg-black/5 disabled:opacity-50 dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                    >
                      <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {isProcessingImage ? '画像を最適化中...' : '画像を選択'}
                      </span>
                    </button>
                    <p className="text-[11px] text-[#696c77] dark:text-[#7f848e]">
                      ドラッグ＆ドロップ、またはペースト（JPEG / PNG / WebP / GIF）
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* 新規作成モードの確定ボタン */}
            {isCreateMode && (
              <div className="mt-6 flex items-center justify-end gap-2 border-t border-black/10 pt-4 dark:border-white/10">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg px-4 py-2 text-xs font-medium text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10"
                >
                  キャンセル
                </button>
                <button
                  type="button"
                  disabled={isSaving || isOverLimit}
                  onClick={handleCreateSubmit}
                  className="rounded-lg bg-[#4078f2] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#3265d6] disabled:opacity-50 dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
                >
                  {isSaving ? '作成中...' : '付箋を作成'}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* モーダル枠外: つながる付箋セクション（関連する付箋の上） */}
        {!isCreateMode && (
          <div className="w-full px-1 pt-1">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div
                onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-xs"
              >
                <Link2 className="h-3.5 w-3.5 text-[#61afef]" aria-hidden="true" />
                <span>つながる付箋</span>
              </div>
            </div>

            {/* 前後の繋がり（小見出しなし・方向バッジ付きカード） */}
            {(prevNotes.length > 0 || nextNotes.length > 0) && (
              <div className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {prevNotes.map((prev) => (
                  <button
                    key={`prev-${prev.id}`}
                    type="button"
                    title="前の付箋へ移動"
                    onClick={(e) => {
                      e.stopPropagation()
                      attemptSelectNote(prev)
                    }}
                    className={`flex items-start gap-2 rounded-xl border p-2.5 text-left text-xs shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl ${getNoteColorClass(
                      prev.color,
                    )}`}
                  >
                    <span className="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-black/8 px-1.5 py-0.5 text-[10px] font-semibold text-[#696c77] dark:bg-white/10 dark:text-[#9da5b4]">
                      <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <p className="line-clamp-2 min-w-0 flex-1 text-[#383a42] dark:text-[#abb2bf]">
                      {getNoteSummary(prev.content, 60) || prev.id}
                    </p>
                  </button>
                ))}

                {nextNotes.map((next) => (
                  <div
                    key={`next-${next.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className={`flex items-start gap-2 rounded-xl border p-2.5 text-xs shadow-lg ${getNoteColorClass(
                      next.color,
                    )}`}
                  >
                    <span className="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-[#fdf4df] px-1.5 py-0.5 text-[10px] font-semibold text-[#986801] dark:bg-[#3b3325] dark:text-[#e5c07b]">
                      <ArrowRight className="h-3 w-3" aria-hidden="true" />
                    </span>
                    <button
                      type="button"
                      title="次の付箋へ移動"
                      onClick={() => attemptSelectNote(next)}
                      className="min-w-0 flex-1 text-left hover:underline"
                    >
                      <p className="line-clamp-2 text-[#383a42] dark:text-[#abb2bf]">
                        {getNoteSummary(next.content, 60) || next.id}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRemoveNextNote(next.id)}
                      title="連結を解除"
                      aria-label="連結を解除"
                      className="shrink-0 rounded p-0.5 text-[#696c77] hover:bg-black/10 hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:bg-white/10"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* 次の付箋の作成 & 既存付箋の検索連結（それぞれ独立した操作） */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"
            >
              <button
                type="button"
                disabled={isSaving}
                onClick={attemptCreateNextNote}
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#4078f2] px-3 py-1.5 text-xs font-semibold text-white shadow-md transition-colors hover:bg-[#3265d6] disabled:opacity-45 dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>次の付箋を作成する</span>
              </button>

              <span
                aria-hidden="true"
                className="hidden h-5 w-px shrink-0 bg-white/30 sm:block"
              />

              <div className="relative min-w-0 flex-1">
                <div className="flex items-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-white/95 px-2.5 py-1.5 shadow-md dark:border-[#3e4451] dark:bg-[#21252b]">
                  <Search className="h-3.5 w-3.5 shrink-0 text-[#a0a1a7] dark:text-[#5c6370]" aria-hidden="true" />
                  <input
                    type="text"
                    value={nextSearch}
                    onChange={(e) => setNextSearch(e.target.value)}
                    placeholder="既存の付箋を検索して連結..."
                    className="w-full bg-transparent text-xs text-[#383a42] placeholder:text-[#a0a1a7] focus:outline-none dark:text-[#abb2bf] dark:placeholder:text-[#5c6370]"
                  />
                  {nextSearch && (
                    <button
                      type="button"
                      onClick={() => setNextSearch('')}
                      aria-label="検索をクリア"
                      className="rounded p-0.5 text-[#a0a1a7] hover:text-[#383a42] dark:text-[#5c6370] dark:hover:text-[#abb2bf]"
                    >
                      <X className="h-3 w-3" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {nextSearch.trim().length > 0 && (
                  <div className="absolute right-0 bottom-full left-0 z-20 mb-1 max-h-48 overflow-y-auto rounded-xl border border-[#dbdbdc] bg-white py-1 shadow-xl dark:border-[#3e4451] dark:bg-[#21252b]">
                    {nextCandidates.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-[#a0a1a7] dark:text-[#5c6370]">
                        該当する付箋はありません
                      </div>
                    ) : (
                      nextCandidates.slice(0, 8).map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => {
                            handleAddNextNote(c.id)
                            setNextSearch('')
                          }}
                          className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[#383a42] hover:bg-[#e2e8f8] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                        >
                          <Plus className="h-3 w-3 shrink-0 text-[#4078f2] dark:text-[#61afef]" aria-hidden="true" />
                          <span className="truncate">
                            {getNoteSummary(c.content, 48) || c.id}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* モーダル枠外: 2ホップ関連付箋エリア（位置・幅はそのまま、余白クリックは背景へ伝播して閉じる） */}
        {!isCreateMode && (
          <div className="w-full px-1 pt-1">
            <div
              className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-xs"
              onClick={(e) => e.stopPropagation()}
            >
              <Sparkles className="h-3.5 w-3.5 text-[#e5c07b]" aria-hidden="true" />
              <span>関連する付箋（{relatedNotes.length}件）</span>
            </div>

            {relatedNotes.length > 0 && (
              <div className="max-h-[38vh] overflow-y-auto pt-1 pr-1 pb-1">
                <div className="grid grid-cols-1 items-start gap-2.5 sm:grid-cols-2">
                  {relatedNotes.map(({ note: rel, sharedTags }) => {
                    const sharedIdSet = new Set(sharedTags.map((t) => t.id))
                    return (
                      <button
                        key={rel.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          attemptSelectNote(rel)
                        }}
                        className={`flex flex-col items-stretch justify-start rounded-xl border p-2 text-left shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl ${getNoteColorClass(
                          rel.color,
                        )}`}
                      >
                        {/* 上部メタデータ領域（一覧カードと同等: ピン・タグ一覧） */}
                        {(rel.is_pinned || rel.tags.length > 0) && (
                          <div className="flex flex-wrap items-center gap-1 px-1.5 pt-0.5 pb-2">
                            {rel.is_pinned && (
                              <span className="mr-0.5 inline-flex shrink-0 items-center">
                                <Pin className="h-3.5 w-3.5 fill-[#c18401] text-[#c18401] dark:fill-[#e5c07b] dark:text-[#e5c07b]" aria-hidden="true" />
                              </span>
                            )}
                            {rel.tags.map((t) => (
                              <span
                                key={t.id}
                                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                  sharedIdSet.has(t.id)
                                    ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                                    : 'bg-black/6 text-[#383a42] dark:bg-white/8 dark:text-[#abb2bf]'
                                }`}
                              >
                                {t.name}
                              </span>
                            ))}
                          </div>
                        )}

                        {/* 本文（一覧カードと同等: 固定高コントラスト枠 + Markdownレンダリング） */}
                        {rel.content && (
                          <div className="markdown-body line-clamp-6 rounded-lg border border-black/8 bg-white/95 px-3 py-2 text-[#383a42] dark:border-white/8 dark:bg-[#21252b]/95 dark:text-[#abb2bf]">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {rel.content}
                            </ReactMarkdown>
                          </div>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
