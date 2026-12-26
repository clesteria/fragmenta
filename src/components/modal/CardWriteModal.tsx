import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  merge,
  untrack,
} from 'solid-js'
import {
  countNoteChars,
  countRenderedNoteChars,
  formatNoteDate,
  getExcludedNextNoteIds,
  processImageToWebp,
  resolveLocalizedErrorMessage,
  sliceNoteChars,
} from '../../domain'
import {
  useModalEscape,
  useModalSubmitShortcut,
  useNoteImage,
} from '../../hooks'
import type { TransactionResult } from '../../repositories'
import type { ImageStore } from '../../storage/imageStore'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import {
  MAX_NOTE_CONTENT_LENGTH,
  MAX_NOTE_RAW_LENGTH,
  type CreateNoteInput,
  type Deck,
  type Note,
  type NoteColor,
  type Tag,
  type UpdateNoteInput,
} from '../../types'
import { CARD_COLORS } from '../cardColors'
import { DialogShell } from '../ui/DialogShell'
import { ModalOverlay } from '../ui/ModalOverlay'
import { ConfirmDialog } from './ConfirmDialog'
import { CardBodyEditor } from './CardBodyEditor'
import { CardWriteBanners } from './CardWriteBanners'
import { CardWriteHeader } from './CardWriteHeader'
import { CardImageSection } from './CardImageSection'
import { CardLinksSection } from './CardLinksSection'
import { CardTagEditor } from './CardTagEditor'

const NOTE_DETAIL_TIMESTAMP_FORMAT = '%Y/%m/%d(%a) %H:%M'

type PendingAction = { type: 'create' } | { type: 'save' } | { type: 'delete' }

type DiscardAction = { type: 'close' } | { type: 'select'; note: Note }

interface ConflictState {
  remoteNotes: Note[]
  remoteTags: Tag[]
  remoteDecks?: Deck[]
  remoteRevision: string | null
  pendingAction: PendingAction
}

interface CardWriteModalProps {
  locale?: Locale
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
    remoteDecks?: Deck[],
  ) => Promise<void>
}

export function CardWriteModal(rawProps: CardWriteModalProps) {
  const props = merge(
    {
      parentNote: null as Note | null,
      defaultTags: [] as Tag[],
    },
    rawProps,
  )

  const isCreateMode = () => props.note === null
  const locale = () => props.locale ?? DEFAULT_LOCALE

  const getInitialTags = () => {
    if (props.note) return props.note.tags.map((t) => t.name)
    if (props.parentNote) return props.parentNote.tags.map((t) => t.name)
    return props.defaultTags.map((t) => t.name)
  }

  const [content, setContent] = createSignal(
    untrack(() => props.note?.content ?? ''),
  )
  const [color, setColor] = createSignal<NoteColor>(
    untrack(() => props.note?.color ?? props.parentNote?.color ?? 'default'),
  )
  const [nextNoteIds, setNextNoteIds] = createSignal<string[]>(
    untrack(() => props.note?.next_note_ids ?? []),
  )
  const [tagNames, setTagNames] = createSignal<string[]>(
    untrack(() => getInitialTags()),
  )
  const [imageId, setImageId] = createSignal<string | null>(
    untrack(() => props.note?.image_id ?? null),
  )
  const [baseRevision, setBaseRevision] = createSignal<string | null>(
    untrack(() => props.currentRevision),
  )

  const [tagInput, setTagInput] = createSignal('')
  const [nextSearch, setNextSearch] = createSignal('')
  const [isSaving, setIsSaving] = createSignal(false)
  const [isProcessingImage, setIsProcessingImage] = createSignal(false)
  const [imageError, setImageError] = createSignal<string | null>(null)
  const [txError, setTxError] = createSignal<string | null>(null)
  const [pasteTruncatedNotice, setPasteTruncatedNotice] = createSignal(false)
  const [conflictState, setConflictState] = createSignal<ConflictState | null>(
    null,
  )
  const [pendingDiscardAction, setPendingDiscardAction] =
    createSignal<DiscardAction | null>(null)

  const {
    imageUrl: previewUrl,
    hasError: previewError,
    retry: retryPreview,
    onImageError: onPreviewImageError,
  } = useNoteImage(imageId, (id) => props.loadImageBlob(id))

  // 表示対象付箋（または新規作成モード・親ノート）が切り替わった際にフォーム状態と baseRevision を同期
  let prevTargetKey: string | null = null
  createEffect(
    () => [props.note?.id, isCreateMode(), props.parentNote?.id] as const,
    ([noteId, createMode, parentId]) => {
      const nextKey = `${noteId ?? ''}:${createMode}:${parentId ?? ''}`
      if (prevTargetKey === null) {
        prevTargetKey = nextKey
        return
      }
      if (nextKey === prevTargetKey) return
      prevTargetKey = nextKey
      if (props.note) {
        setContent(props.note.content)
        setColor(props.note.color ?? 'default')
        setNextNoteIds(props.note.next_note_ids)
        setTagNames(props.note.tags.map((t) => t.name))
        setImageId(props.note.image_id ?? null)
      } else {
        setContent('')
        setColor(props.parentNote?.color ?? 'default')
        setNextNoteIds([])
        setTagNames(
          props.parentNote
            ? props.parentNote.tags.map((t) => t.name)
            : props.defaultTags.map((t) => t.name),
        )
        setImageId(null)
      }
      setBaseRevision(props.currentRevision)
      setTagInput('')
      setNextSearch('')
      setImageError(null)
      setTxError(null)
      setPasteTruncatedNotice(false)
      setConflictState(null)
      setPendingDiscardAction(null)
    },
  )

  const charCount = createMemo(() => countRenderedNoteChars(content()))
  const isOverLimit = () =>
    charCount() > MAX_NOTE_CONTENT_LENGTH ||
    countNoteChars(content()) > MAX_NOTE_RAW_LENGTH

  const isDirty = createMemo(() => {
    const currentTags = tagNames()
    const currentNextIds = nextNoteIds()
    if (!props.note) {
      const origColor = props.parentNote?.color ?? 'default'
      const origTags = props.parentNote
        ? props.parentNote.tags.map((t) => t.name)
        : props.defaultTags.map((t) => t.name)
      const tagsChanged =
        origTags.length !== currentTags.length ||
        origTags.some((t, idx) => t !== currentTags[idx])

      return (
        content().length > 0 ||
        color() !== origColor ||
        imageId() !== null ||
        currentNextIds.length > 0 ||
        tagsChanged
      )
    }
    const origColor = props.note.color ?? 'default'
    const origTags = props.note.tags.map((t) => t.name)
    const tagsChanged =
      origTags.length !== currentTags.length ||
      origTags.some((t, idx) => t !== currentTags[idx])
    const nextChanged =
      props.note.next_note_ids.length !== currentNextIds.length ||
      props.note.next_note_ids.some((id, idx) => id !== currentNextIds[idx])

    return (
      content() !== props.note.content ||
      color() !== origColor ||
      (imageId() ?? null) !== (props.note.image_id ?? null) ||
      nextChanged ||
      tagsChanged
    )
  })

  const canSubmit = () =>
    isCreateMode()
      ? !isSaving() &&
        !isOverLimit() &&
        isDirty() &&
        (content().trim().length > 0 || imageId() !== null)
      : !isSaving() && !isOverLimit() && isDirty()

  const runPendingAction = async (
    action: PendingAction,
    forceOverwrite = false,
  ) => {
    setTxError(null)
    setConflictState(null)

    if (action.type === 'create') {
      const trimmed = content().trim()
      const currentImageId = imageId()
      if (!trimmed && !currentImageId) {
        props.onClose()
        return
      }
      if (countNoteChars(trimmed) > MAX_NOTE_RAW_LENGTH) {
        setTxError(
          getLocalizedText(locale(), {
            en: `Raw body must be ${MAX_NOTE_RAW_LENGTH} characters or less`,
            ja: `生テキストは ${MAX_NOTE_RAW_LENGTH} 文字以内で入力してください`,
          }),
        )
        return
      }
      if (countRenderedNoteChars(trimmed) > MAX_NOTE_CONTENT_LENGTH) {
        setTxError(
          getLocalizedText(locale(), {
            en: `Body must be ${MAX_NOTE_CONTENT_LENGTH} characters or less`,
            ja: `本文は ${MAX_NOTE_CONTENT_LENGTH} 文字以内で入力してください`,
          }),
        )
        return
      }
      setIsSaving(true)
      try {
        const input: CreateNoteInput = {
          content: trimmed,
          color: color(),
          is_pinned: false,
          next_note_ids: nextNoteIds(),
          tagNames: tagNames(),
          ...(currentImageId ? { image_id: currentImageId } : {}),
        }
        const result = props.parentNote
          ? await props.onCommitCreateLinked(
              props.parentNote.id,
              input,
              baseRevision(),
              { forceOverwrite },
            )
          : await props.onCommitCreate(input, baseRevision(), {
              forceOverwrite,
            })

        if (result.status === 'conflict') {
          setConflictState({
            remoteNotes: result.remoteNotes,
            remoteTags: result.remoteTags,
            remoteDecks: result.remoteDecks,
            remoteRevision: result.remoteRevision,
            pendingAction: action,
          })
          return
        }
        props.onClose()
      } catch (e) {
        setTxError(
          resolveLocalizedErrorMessage(e, locale(), {
            en: 'Failed to create card',
            ja: 'Card の作成に失敗しました',
          }),
        )
      } finally {
        setIsSaving(false)
      }
      return
    }

    if (action.type === 'delete') {
      if (!props.note) return
      setIsSaving(true)
      try {
        const result = await props.onCommitDelete(
          props.note.id,
          baseRevision(),
          { forceOverwrite },
        )
        if (result.status === 'conflict') {
          setConflictState({
            remoteNotes: result.remoteNotes,
            remoteTags: result.remoteTags,
            remoteDecks: result.remoteDecks,
            remoteRevision: result.remoteRevision,
            pendingAction: action,
          })
          return
        }
        props.onClose()
      } catch (e) {
        setTxError(
          resolveLocalizedErrorMessage(e, locale(), {
            en: 'Failed to delete card',
            ja: 'Card の削除に失敗しました',
          }),
        )
      } finally {
        setIsSaving(false)
      }
      return
    }

    // save（編集モードの確定保存）
    if (props.note && isDirty()) {
      const currentContent = content()
      if (countNoteChars(currentContent) > MAX_NOTE_RAW_LENGTH) {
        setTxError(
          getLocalizedText(locale(), {
            en: `Raw body must be ${MAX_NOTE_RAW_LENGTH} characters or less`,
            ja: `生テキストは ${MAX_NOTE_RAW_LENGTH} 文字以内で入力してください`,
          }),
        )
        return
      }
      if (countRenderedNoteChars(currentContent) > MAX_NOTE_CONTENT_LENGTH) {
        setTxError(
          getLocalizedText(locale(), {
            en: `Body must be ${MAX_NOTE_CONTENT_LENGTH} characters or less`,
            ja: `本文は ${MAX_NOTE_CONTENT_LENGTH} 文字以内で入力してください`,
          }),
        )
        return
      }
      setIsSaving(true)
      try {
        const result = await props.onCommitUpdate(
          props.note.id,
          {
            content: currentContent,
            color: color(),
            is_pinned: props.note.is_pinned,
            next_note_ids: nextNoteIds(),
            tagNames: tagNames(),
            image_id: imageId(),
          },
          baseRevision(),
          { forceOverwrite },
        )
        if (result.status === 'conflict') {
          setConflictState({
            remoteNotes: result.remoteNotes,
            remoteTags: result.remoteTags,
            remoteDecks: result.remoteDecks,
            remoteRevision: result.remoteRevision,
            pendingAction: action,
          })
          return
        }
      } catch (e) {
        setTxError(
          resolveLocalizedErrorMessage(e, locale(), {
            en: 'Failed to save changes',
            ja: '変更の保存に失敗しました',
          }),
        )
        return
      } finally {
        setIsSaving(false)
      }
    }

    props.onClose()
  }

  const executeDiscardAction = (action: DiscardAction) => {
    if (action.type === 'close') {
      props.onClose()
    } else if (action.type === 'select') {
      props.onSelectNote(action.note)
    }
  }

  const attemptDiscardAction = (action: DiscardAction) => {
    if (isSaving()) return
    if (!isDirty()) {
      executeDiscardAction(action)
      return
    }
    setPendingDiscardAction(action)
  }

  const attemptClose = () => {
    attemptDiscardAction({ type: 'close' })
  }

  const attemptSelectNote = (target: Note) => {
    attemptDiscardAction({ type: 'select', note: target })
  }

  // Escapeキーで閉じる（確認ダイアログ表示中はダイアログがスタック最前面で処理）
  useModalEscape({ onEscape: attemptClose })

  // 前後の連結付箋（編集モード時）
  const prevNotes = createMemo(() => {
    const currentNote = props.note
    return currentNote
      ? props.allNotes.filter((n) => n.next_note_ids.includes(currentNote.id))
      : []
  })
  const nextNotes = createMemo(() => {
    const map = new Map(props.allNotes.map((n) => [n.id, n]))
    return nextNoteIds()
      .map((id) => map.get(id))
      .filter((n): n is Note => n !== undefined)
  })

  // リンク追加候補（循環参照・既にリンク済みを除外）
  const excludedNextIds = createMemo(() =>
    props.note
      ? getExcludedNextNoteIds(props.note.id, props.allNotes)
      : new Set<string>(),
  )

  const nextCandidates = createMemo(() => {
    const selectedSet = new Set(nextNoteIds())
    const excluded = excludedNextIds()
    const q = nextSearch().trim().toLowerCase()
    return props.allNotes.filter((n) => {
      if (excluded.has(n.id) || selectedSet.has(n.id)) return false
      if (!q) return true
      return n.content.toLowerCase().includes(q)
    })
  })

  // タグオートコンプリート候補
  const tagSuggestions = createMemo(() => {
    const q = tagInput().trim().toLowerCase()
    if (!q) return []
    const currentTags = tagNames()
    return props.allTags.filter(
      (t) =>
        t.name.toLowerCase().includes(q) &&
        !currentTags.some((n) => n.toLowerCase() === t.name.toLowerCase()),
    )
  })

  const handleContentChange = (value: string, isComposing = false): string => {
    if (isComposing) {
      // IME 変換中は未確定文字列を保護するため切り詰めを行わずそのまま反映する
      setContent(value)
      return value
    }

    const sliced = sliceNoteChars(value, MAX_NOTE_RAW_LENGTH)
    setContent(sliced)

    if (countNoteChars(value) > MAX_NOTE_RAW_LENGTH) {
      setPasteTruncatedNotice(true)
    } else if (countNoteChars(sliced) <= MAX_NOTE_RAW_LENGTH) {
      setPasteTruncatedNotice(false)
    }

    return sliced
  }

  const handleContentPaste = (
    e: ClipboardEvent & { currentTarget: HTMLTextAreaElement },
  ) => {
    const pastedText = e.clipboardData?.getData('text/plain')
    if (pastedText === undefined) return

    const { selectionStart, selectionEnd } = e.currentTarget
    const currentContent = content()
    const before = currentContent.slice(
      0,
      selectionStart ?? currentContent.length,
    )
    const after = currentContent.slice(selectionEnd ?? currentContent.length)
    const nextRaw = `${before}${pastedText}${after}`

    if (countNoteChars(nextRaw) > MAX_NOTE_RAW_LENGTH) {
      setPasteTruncatedNotice(true)
    } else if (countNoteChars(nextRaw) <= MAX_NOTE_RAW_LENGTH) {
      setPasteTruncatedNotice(false)
    }
  }

  const handleColorChange = (newColor: NoteColor) => {
    setColor(newColor)
  }

  const colorButtonRefs: (HTMLButtonElement | undefined)[] = []

  const handleColorKeyDown = (e: KeyboardEvent, currentIndex: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const delta = e.key === 'ArrowRight' ? 1 : -1
    const nextIndex =
      (currentIndex + delta + CARD_COLORS.length) % CARD_COLORS.length
    const nextColor = CARD_COLORS[nextIndex]
    if (!nextColor) return
    handleColorChange(nextColor.id)
    colorButtonRefs[nextIndex]?.focus()
  }

  const handleAddTag = (rawName: string) => {
    const trimmed = rawName.trim()
    if (!trimmed) return
    if (tagNames().some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setTagInput('')
      return
    }
    setTagNames((prev) => [...prev, trimmed])
    setTagInput('')
  }

  const handleRemoveTag = (name: string) => {
    setTagNames((prev) => prev.filter((t) => t !== name))
  }

  const handleAttachImageFile = async (file: File) => {
    if (isProcessingImage()) return
    setImageError(null)
    setIsProcessingImage(true)
    try {
      const webpBlob = await processImageToWebp(file)
      const newId = crypto.randomUUID()
      await props.imageStore.save(newId, webpBlob)
      setImageId(newId)
    } catch (e) {
      setImageError(
        resolveLocalizedErrorMessage(e, locale(), {
          en: 'Failed to attach image',
          ja: '画像の添付に失敗しました',
        }),
      )
    } finally {
      setIsProcessingImage(false)
    }
  }

  const handlePasteInModal = (e: ClipboardEvent) => {
    const files = e.clipboardData?.files
    if (files && files.length > 0) {
      const file = files[0]
      if (
        file.type.startsWith('image/') ||
        file.name.toLowerCase().endsWith('.svg')
      ) {
        e.preventDefault()
        void handleAttachImageFile(file)
      }
    }
  }

  const handleAddNextNote = (nextId: string) => {
    if (!nextId || nextNoteIds().includes(nextId)) return
    setNextNoteIds((prev) => [...prev, nextId])
  }

  const handleRemoveNextNote = (nextId: string) => {
    setNextNoteIds((prev) => prev.filter((id) => id !== nextId))
  }

  const handleCreateSubmit = () => {
    if (isSaving()) return
    void runPendingAction({ type: 'create' })
  }

  const handleSaveSubmit = () => {
    if (isSaving()) return
    void runPendingAction({ type: 'save' })
  }

  useModalSubmitShortcut({
    enabled: () =>
      canSubmit() &&
      pendingDiscardAction() === null &&
      conflictState() === null,
    onSubmit: () =>
      isCreateMode() ? handleCreateSubmit() : handleSaveSubmit(),
  })

  const handleDelete = () => {
    if (!props.note || isSaving()) return
    void runPendingAction({ type: 'delete' })
  }

  const handleResolveAcceptRemote = async () => {
    const currentConflict = conflictState()
    if (!currentConflict) return
    setIsSaving(true)
    setTxError(null)
    try {
      const { remoteNotes, remoteTags, remoteDecks, remoteRevision } =
        currentConflict
      await props.onAcceptRemoteConflict(
        remoteNotes,
        remoteTags,
        remoteRevision,
        remoteDecks,
      )
      setConflictState(null)
      setBaseRevision(remoteRevision)

      if (props.note) {
        const refreshed = remoteNotes.find((n) => n.id === props.note!.id)
        if (!refreshed) {
          props.onClose()
          return
        }
        setContent(refreshed.content)
        setColor(refreshed.color ?? 'default')
        setNextNoteIds(refreshed.next_note_ids)
        setTagNames(refreshed.tags.map((t) => t.name))
      }
    } catch (e) {
      setTxError(
        resolveLocalizedErrorMessage(e, locale(), {
          en: 'Failed to apply latest data',
          ja: '最新データの反映に失敗しました',
        }),
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleResolveForceOverwrite = () => {
    const currentConflict = conflictState()
    if (!currentConflict || isSaving()) return
    void runPendingAction(currentConflict.pendingAction, true)
  }

  const createdAtLabel = createMemo(() =>
    !isCreateMode() && props.note
      ? formatNoteDate(props.note.created_at, NOTE_DETAIL_TIMESTAMP_FORMAT)
      : '',
  )
  const updatedAtLabel = createMemo(() =>
    !isCreateMode() && props.note
      ? formatNoteDate(props.note.updated_at, NOTE_DETAIL_TIMESTAMP_FORMAT)
      : '',
  )

  return (
    <ModalOverlay variant="scrollable" onClose={attemptClose}>
      <div class="mx-auto flex min-h-full w-full max-w-2xl flex-col items-center justify-center gap-4 py-2">
        <DialogShell
          ariaLabel={isCreateMode() ? 'New card' : 'Edit card'}
          size="2xl"
        >
          <div onPaste={handlePasteInModal}>
            <CardWriteHeader
              isCreateMode={isCreateMode()}
              isSaving={isSaving()}
              canSubmit={canSubmit()}
              onDelete={handleDelete}
              onSubmit={() =>
                isCreateMode() ? handleCreateSubmit() : handleSaveSubmit()
              }
              onClose={attemptClose}
            />

            <CardWriteBanners
              locale={locale()}
              isCreateMode={isCreateMode()}
              parentNote={props.parentNote}
              hasConflict={Boolean(conflictState())}
              isSaving={isSaving()}
              txError={txError()}
              onAcceptRemoteConflict={() => void handleResolveAcceptRemote()}
              onForceOverwriteConflict={handleResolveForceOverwrite}
              onDismissTxError={() => setTxError(null)}
            />

            {/* ボディ＋メタデータ */}
            <div class="px-5 py-4 sm:py-5">
              <CardBodyEditor
                content={content()}
                charCount={charCount()}
                isOverLimit={isOverLimit()}
                focusKey={
                  isCreateMode()
                    ? `create:${props.parentNote?.id ?? ''}`
                    : `edit:${props.note?.id ?? ''}`
                }
                pasteTruncatedNotice={pasteTruncatedNotice()}
                onContentChange={handleContentChange}
                onContentPaste={handleContentPaste}
                onDismissPasteNotice={() => setPasteTruncatedNotice(false)}
              />

              {/* メタデータ設定領域 */}
              <div class="mt-5 space-y-4 border-t border-th-border pt-4">
                {/* 付箋カラー選択 */}
                <div class="flex items-center gap-2.5">
                  <span class="w-7 shrink-0 text-xs font-semibold text-th-text-muted">
                    Color
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Card color"
                    class="flex items-center gap-2"
                  >
                    <For each={CARD_COLORS}>
                      {(c, index) => {
                        const isSelected = () => color() === c.id
                        return (
                          <button
                            ref={(el) => {
                              colorButtonRefs[index()] = el
                            }}
                            type="button"
                            role="radio"
                            aria-checked={isSelected() ? 'true' : 'false'}
                            tabindex={isSelected() ? 0 : -1}
                            onClick={() => handleColorChange(c.id)}
                            onKeyDown={(e) => handleColorKeyDown(e, index())}
                            title={c.label}
                            aria-label={`Card color: ${c.ariaLabel}`}
                            class={[
                              'h-5 w-5 rounded-full border transition-transform',
                              c.swatchClass,
                              isSelected() && 'scale-110 ring-2 ring-th-accent',
                            ]}
                          />
                        )
                      }}
                    </For>
                  </div>
                </div>

                <CardTagEditor
                  tagInput={tagInput()}
                  tagSuggestions={tagSuggestions()}
                  tagNames={tagNames()}
                  onTagInputChange={setTagInput}
                  onAddTag={handleAddTag}
                  onRemoveTag={handleRemoveTag}
                />

                {/* 画像添付（最大1枚） */}
                <CardImageSection
                  imageId={imageId()}
                  previewUrl={previewUrl()}
                  previewError={previewError()}
                  onRetryPreview={retryPreview}
                  onPreviewImageError={onPreviewImageError}
                  isProcessingImage={isProcessingImage()}
                  isSaving={isSaving()}
                  imageError={imageError()}
                  onAttachFile={handleAttachImageFile}
                  onRemoveImage={() => setImageId(null)}
                />

                {/* モーダル枠内: つながる付箋セクション（編集時のみ） */}
                <Show when={!isCreateMode()}>
                  <div class="border-t border-th-border pt-4">
                    <CardLinksSection
                      prevNotes={prevNotes()}
                      nextNotes={nextNotes()}
                      nextCandidates={nextCandidates()}
                      nextSearch={nextSearch()}
                      onNextSearchChange={setNextSearch}
                      onSelectNote={attemptSelectNote}
                      onAddNextNote={handleAddNextNote}
                      onRemoveNextNote={handleRemoveNextNote}
                    />
                  </div>
                </Show>

                {/* 作成日時・更新日時（編集時のみ、環境変数にかかわらず常時表示） */}
                <Show
                  when={
                    !isCreateMode() &&
                    props.note &&
                    (createdAtLabel() || updatedAtLabel())
                      ? props.note
                      : null
                  }
                >
                  {(currentNote) => (
                    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-th-border pt-3 text-xs text-th-text-muted tabular-nums">
                      <Show when={createdAtLabel()}>
                        <span>
                          Created:{' '}
                          <time datetime={currentNote().created_at}>
                            {createdAtLabel()}
                          </time>
                        </span>
                      </Show>
                      <Show when={updatedAtLabel()}>
                        <span>
                          Updated:{' '}
                          <time datetime={currentNote().updated_at}>
                            {updatedAtLabel()}
                          </time>
                        </span>
                      </Show>
                    </div>
                  )}
                </Show>
              </div>
            </div>
          </div>
        </DialogShell>
      </div>

      <Show when={pendingDiscardAction()}>
        {(action) => (
          <ConfirmDialog
            title={getLocalizedText(locale(), {
              en: 'Discard changes?',
              ja: '変更を破棄しますか？',
            })}
            description={getLocalizedText(locale(), {
              en: 'You have unsaved changes. Closing now will discard them.',
              ja: '保存されていない変更があります。このまま閉じると変更内容は失われます。',
            })}
            confirmLabel="Discard and close"
            cancelLabel="Back to editing"
            onConfirm={() => {
              const current = action()
              setPendingDiscardAction(null)
              executeDiscardAction(current)
            }}
            onCancel={() => setPendingDiscardAction(null)}
          />
        )}
      </Show>
    </ModalOverlay>
  )
}
