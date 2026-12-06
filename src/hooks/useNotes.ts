import { useCallback, useEffect, useRef, useState } from 'react'
import { RemoteAuthError, RemotePartialSyncError } from '../byos'
import {
  filterOptionsToDeckConditions,
  movePinnedTagOrder,
  removeDeckReferences,
  setTagsPinned,
  validateDeckLinks,
} from '../domain'
import {
  ByosNoteRepository,
  LocalNoteRepository,
  type NoteRepository,
  type TransactionResult,
} from '../repositories'
import type {
  CreateNoteInput,
  Deck,
  DeckConditions,
  Note,
  NoteColor,
  NoteSortBy,
  Tag,
  TagConfig,
  UpdateNoteInput,
} from '../types'
import {
  buildNextDecksAfterSave,
  buildNoteOrderUpdates,
  buildReorderedDecks,
  extractTargetImageIds,
  resolveDeletedTagIds,
} from './noteStateUtils'
import { useNoteFilters } from './useNoteFilters'

export interface DeleteUndoState {
  label: string
  notes: Note[]
  tagConfigs: TagConfig[]
  decks?: Deck[]
  images: Array<{ id: string; blob: Blob }>
}

const UNDO_TIMEOUT_MS = 6000

/**
 * 付箋・タグのメモリ内キャッシュ、動的タグドリルダウン、CRUD・同期トランザクションを提供するカスタムフック。
 */
export function useNotes(
  repository: NoteRepository,
  sortOptions?: {
    pinnedSortBy?: NoteSortBy
    normalSortBy?: NoteSortBy
    bundleChains?: boolean
    onWarning?: (message: string) => void
    onAuthExpired?: () => void
  },
) {
  const [notes, setNotes] = useState<Note[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [tagConfigs, setTagConfigs] = useState<TagConfig[]>([])
  const [decks, setDecks] = useState<Deck[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadedRepository, setLoadedRepository] =
    useState<NoteRepository | null>(null)
  const activeRepositoryRef = useRef(repository)
  activeRepositoryRef.current = repository
  const onWarningRef = useRef(sortOptions?.onWarning)
  onWarningRef.current = sortOptions?.onWarning
  const onAuthExpiredRef = useRef(sortOptions?.onAuthExpired)
  onAuthExpiredRef.current = sortOptions?.onAuthExpired

  const flushRepairWarnings = useCallback(() => {
    const warnings = repository.consumeRepairWarnings?.()
    if (!warnings || warnings.length === 0) return
    for (const msg of warnings) {
      onWarningRef.current?.(msg)
    }
  }, [repository])
  const [isSyncing, setIsSyncing] = useState(false)
  const [hasPendingChanges, setHasPendingChanges] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [revision, setRevision] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [deleteUndo, setDeleteUndo] = useState<DeleteUndoState | null>(null)

  const isByos = repository instanceof ByosNoteRepository

  const {
    sortedDecks,
    filteredNotes,
    chains,
    pinnedChains,
    normalChains,
    tagFacets,
    selectedTags,
    selectedTagIds,
    excludedTags,
    excludedTagIds,
    selectedDecks,
    excludedDecks,
    includedDeckIds,
    excludedDeckIds,
    untaggedOnly,
    excludeUntagged,
    untaggedCount,
    mediaFilter,
    excludedMediaFilter,
    selectedColors,
    excludedColors,
    searchQuery,
    setSearchQuery,
    selectTag,
    removeTag,
    excludeTag,
    removeExcludedTag,
    navigateBreadcrumb,
    selectUntagged,
    clearUntagged,
    selectExcludeUntagged,
    clearExcludeUntagged,
    toggleMediaFilter,
    excludeMediaFilter,
    clearMediaFilter,
    clearExcludedMediaFilter,
    toggleColorFilter,
    excludeColorFilter,
    removeColorFilter,
    removeExcludedColorFilter,
    clearFilters,
    toggleDeck,
    selectDeck,
    removeDeck,
    excludeDeck,
    removeExcludedDeck,
    removeDeletedTagIdsFromSelection,
    removeDeckIdFromSelection,
  } = useNoteFilters({
    notes,
    tags,
    tagConfigs,
    decks,
    resetKey: repository,
    sortOptions,
  })

  useEffect(() => {
    setDeleteUndo(null)
  }, [repository])

  useEffect(() => {
    if (!deleteUndo) return
    const timer = window.setTimeout(() => {
      setDeleteUndo(null)
    }, UNDO_TIMEOUT_MS)
    return () => {
      window.clearTimeout(timer)
    }
  }, [deleteUndo])

  const captureDeleteUndo = useCallback(
    async (
      label: string,
      targetNoteIds?: string[],
    ): Promise<DeleteUndoState> => {
      const images: Array<{ id: string; blob: Blob }> = []
      const imageIds = extractTargetImageIds(notes, targetNoteIds)
      if (imageIds.length > 0) {
        const fetched = await Promise.all(
          imageIds.map(async (id) => {
            const blob = await repository.getImageBlob(id)
            return blob ? { id, blob } : null
          }),
        )
        for (const item of fetched) {
          if (item) images.push(item)
        }
      }
      return {
        label,
        notes: structuredClone(notes),
        tagConfigs: structuredClone(tagConfigs),
        decks: structuredClone(decks),
        images,
      }
    },
    [notes, tagConfigs, decks, repository],
  )

  const dismissDeleteUndo = useCallback(() => {
    setDeleteUndo(null)
  }, [])

  const reload = useCallback(async () => {
    try {
      const [loadedNotes, loadedTags, loadedTagConfigs, loadedDecks] =
        await Promise.all([
          repository.getAllNotes(),
          repository.getAllTags(),
          repository.getTagConfigs(),
          repository.getDecks(),
        ])
      if (activeRepositoryRef.current !== repository) return
      setNotes(loadedNotes)
      setTags(loadedTags)
      setTagConfigs(loadedTagConfigs)
      setDecks(loadedDecks)
      if (repository instanceof ByosNoteRepository) {
        setRevision(repository.getRevision())
        setHasPendingChanges(repository.hasPendingChanges())
      } else {
        setRevision(null)
        setHasPendingChanges(false)
      }
      setError(null)
      flushRepairWarnings()
    } catch (e) {
      if (activeRepositoryRef.current !== repository) return
      setError(
        e instanceof Error ? e.message : 'データの読み込みに失敗しました',
      )
    } finally {
      if (activeRepositoryRef.current === repository) {
        setIsLoading(false)
      }
    }
  }, [repository, flushRepairWarnings])

  const undoDelete = useCallback(async () => {
    if (!deleteUndo) return
    const target = deleteUndo
    setDeleteUndo(null)
    await repository.restoreSnapshot({
      notes: target.notes,
      tagConfigs: target.tagConfigs,
      decks: target.decks,
      images: target.images,
    })
    await reload()
  }, [deleteUndo, repository, reload])

  const syncFromRemote = useCallback(
    async (force = false, options?: { silent?: boolean }) => {
      if (!(repository instanceof ByosNoteRepository)) return
      setIsSyncing(true)
      try {
        const result = await repository.syncFromRemote(force)
        if (activeRepositoryRef.current !== repository) return
        if (result.updated) {
          setNotes(result.notes)
          setTags(result.tags)
          if (result.tagConfigs) {
            setTagConfigs(result.tagConfigs)
          }
          if (result.decks) {
            setDecks(result.decks)
          }
        }
        setRevision(result.revision)
        setHasPendingChanges(result.hasPendingChanges)
        if (!result.hasPendingChanges) {
          setLastSyncedAt(new Date().toISOString())
        }
        setError(null)
        flushRepairWarnings()
      } catch (e) {
        if (e instanceof RemoteAuthError) {
          onAuthExpiredRef.current?.()
        }
        if (!options?.silent || e instanceof RemoteAuthError) {
          setError(
            e instanceof Error ? e.message : 'リモート同期に失敗しました',
          )
        }
      } finally {
        setIsSyncing(false)
      }
    },
    [repository, flushRepairWarnings],
  )

  const checkRemoteUpdate = useCallback(async (): Promise<boolean> => {
    if (!(repository instanceof ByosNoteRepository)) return false
    try {
      return await repository.checkRemoteUpdate()
    } catch (e) {
      if (e instanceof RemoteAuthError) {
        onAuthExpiredRef.current?.()
        setError(e.message)
      }
      return false
    }
  }, [repository])

  const discardPendingChanges = useCallback(async () => {
    if (!(repository instanceof ByosNoteRepository)) return
    setIsSyncing(true)
    try {
      const result = await repository.discardPendingChanges()
      setNotes(result.notes)
      setTags(result.tags)
      if (result.tagConfigs) {
        setTagConfigs(result.tagConfigs)
      }
      if (result.decks) {
        setDecks(result.decks)
      }
      setRevision(result.revision)
      setHasPendingChanges(result.hasPendingChanges)
      setLastSyncedAt(new Date().toISOString())
      setError(null)
      flushRepairWarnings()
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : '未同期変更の破棄・再取得に失敗しました',
      )
    } finally {
      setIsSyncing(false)
    }
  }, [repository, flushRepairWarnings])

  useEffect(() => {
    let cancelled = false
    const init = async () => {
      setIsLoading(true)
      await reload()
      if (
        !cancelled &&
        repository instanceof ByosNoteRepository &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        await syncFromRemote(false, { silent: true })
      }
      if (!cancelled) {
        setLoadedRepository(repository)
      }
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [reload, syncFromRemote, repository])

  const applyCommittedResult = useCallback(
    (result: Extract<TransactionResult, { status: 'committed' }>) => {
      setNotes(result.notes)
      setTags(result.tags)
      if (result.tagConfigs) {
        setTagConfigs(result.tagConfigs)
      }
      if (result.decks) {
        setDecks(result.decks)
      }
      setRevision(result.revision)
      if (repository instanceof ByosNoteRepository) {
        setHasPendingChanges(repository.hasPendingChanges())
        if (!repository.hasPendingChanges()) {
          setLastSyncedAt(new Date().toISOString())
        }
      } else {
        setHasPendingChanges(false)
        setLastSyncedAt(new Date().toISOString())
      }
      setError(null)
    },
    [repository],
  )

  const runNoteTransaction = useCallback(
    async (
      byosAction: (repo: ByosNoteRepository) => Promise<TransactionResult>,
      localAction: () => Promise<void>,
    ): Promise<TransactionResult> => {
      setDeleteUndo(null)
      if (repository instanceof ByosNoteRepository) {
        const result = await byosAction(repository)
        if (result.status === 'committed') {
          applyCommittedResult(result)
        }
        return result
      }

      await localAction()
      const [loadedNotes, loadedTags, loadedTagConfigs] = await Promise.all([
        repository.getAllNotes(),
        repository.getAllTags(),
        repository.getTagConfigs(),
      ])
      setNotes(loadedNotes)
      setTags(loadedTags)
      setTagConfigs(loadedTagConfigs)
      return {
        status: 'committed',
        notes: loadedNotes,
        tags: loadedTags,
        revision: null,
      }
    },
    [repository, applyCommittedResult],
  )

  const commitCreateNote = useCallback(
    (
      input: CreateNoteInput,
      baseRevision: string | null,
      options?: { forceOverwrite?: boolean },
    ): Promise<TransactionResult> =>
      runNoteTransaction(
        async (repo) => {
          const { result } = await repo.commitCreateNote(
            input,
            baseRevision,
            options,
          )
          return result
        },
        async () => {
          await repository.createNote(input)
        },
      ),
    [repository, runNoteTransaction],
  )

  const commitCreateLinkedNote = useCallback(
    (
      parentId: string,
      input: CreateNoteInput,
      baseRevision: string | null,
      options?: { forceOverwrite?: boolean },
    ): Promise<TransactionResult> =>
      runNoteTransaction(
        async (repo) => {
          const { result } = await repo.commitCreateLinkedNote(
            parentId,
            input,
            baseRevision,
            options,
          )
          return result
        },
        async () => {
          if (repository instanceof LocalNoteRepository) {
            await repository.createLinkedNote(parentId, input)
          } else {
            const created = await repository.createNote(input)
            const all = await repository.getAllNotes()
            const parent = all.find((n) => n.id === parentId)
            if (parent) {
              await repository.updateNote(parentId, {
                next_note_ids: [...parent.next_note_ids, created.id],
              })
            }
          }
        },
      ),
    [repository, runNoteTransaction],
  )

  const commitUpdateNote = useCallback(
    (
      id: string,
      input: UpdateNoteInput,
      baseRevision: string | null,
      options?: { forceOverwrite?: boolean },
    ): Promise<TransactionResult> =>
      runNoteTransaction(
        (repo) => repo.commitUpdateNote(id, input, baseRevision, options),
        async () => {
          await repository.updateNote(id, input)
        },
      ),
    [repository, runNoteTransaction],
  )

  const commitDeleteNote = useCallback(
    async (
      id: string,
      baseRevision: string | null,
      options?: { forceOverwrite?: boolean },
    ): Promise<TransactionResult> => {
      const undo = await captureDeleteUndo('付箋を削除しました', [id])
      const res = await runNoteTransaction(
        (repo) => repo.commitDeleteNote(id, baseRevision, options),
        () => repository.deleteNote(id),
      )
      if (res.status === 'committed') {
        setDeleteUndo(undo)
      }
      return res
    },
    [repository, runNoteTransaction, captureDeleteUndo],
  )

  const pushPendingChanges = useCallback(
    async (options?: {
      forceOverwrite?: boolean
    }): Promise<TransactionResult> => {
      if (!(repository instanceof ByosNoteRepository)) {
        return {
          status: 'committed',
          notes,
          tags,
          revision: null,
        }
      }
      setIsSyncing(true)
      try {
        const result = await repository.pushPendingChanges(options)
        if (result.status === 'committed') {
          applyCommittedResult(result)
        }
        return result
      } catch (e) {
        if (e instanceof RemoteAuthError) {
          onAuthExpiredRef.current?.()
        }
        if (e instanceof RemotePartialSyncError) {
          setRevision(e.updatedRevision)
          setHasPendingChanges(true)
        }
        const message =
          e instanceof Error ? e.message : 'リモートへの同期に失敗しました'
        setError(message)
        throw e
      } finally {
        setIsSyncing(false)
      }
    },
    [repository, notes, tags, applyCommittedResult],
  )

  const acceptRemoteConflict = useCallback(
    async (
      remoteNotes: Note[],
      remoteTags: Tag[],
      remoteRevision: string | null,
    ) => {
      if (repository instanceof ByosNoteRepository) {
        await repository.acceptRemoteSnapshot(remoteNotes, remoteRevision)
      }
      setNotes(remoteNotes)
      setTags(remoteTags)
      setRevision(remoteRevision)
      setHasPendingChanges(false)
      setLastSyncedAt(new Date().toISOString())
      setError(null)
    },
    [repository],
  )

  const pinTags = useCallback(
    async (tagNames: string[], pinned: boolean) => {
      const next = setTagsPinned(tagConfigs, tagNames, pinned)
      const saved = await repository.saveTagConfigs(next)
      setTagConfigs(saved)
      if (repository instanceof ByosNoteRepository) {
        setHasPendingChanges(repository.hasPendingChanges())
      }
      setError(null)
    },
    [repository, tagConfigs],
  )

  const movePinnedTag = useCallback(
    async (tagName: string, direction: 'up' | 'down') => {
      const next = movePinnedTagOrder(tagConfigs, tagName, direction)
      const saved = await repository.saveTagConfigs(next)
      setTagConfigs(saved)
      if (repository instanceof ByosNoteRepository) {
        setHasPendingChanges(repository.hasPendingChanges())
      }
      setError(null)
    },
    [repository, tagConfigs],
  )

  const deleteTags = useCallback(
    async (tagNames: string[]) => {
      const label =
        tagNames.length === 1
          ? `タグ「${tagNames[0]}」を削除しました`
          : `${tagNames.length}件のタグを削除しました`
      const undo = await captureDeleteUndo(label)
      const deletedIds = resolveDeletedTagIds(tags, tagNames)

      await repository.deleteTags(tagNames)
      const [loadedNotes, loadedTags, loadedTagConfigs, loadedDecks] =
        await Promise.all([
          repository.getAllNotes(),
          repository.getAllTags(),
          repository.getTagConfigs(),
          repository.getDecks(),
        ])
      if (activeRepositoryRef.current !== repository) return
      setNotes(loadedNotes)
      setTags(loadedTags)
      setTagConfigs(loadedTagConfigs)
      setDecks(loadedDecks)

      removeDeletedTagIdsFromSelection(deletedIds)
      if (repository instanceof ByosNoteRepository) {
        setHasPendingChanges(repository.hasPendingChanges())
      }
      setError(null)
      setDeleteUndo(undo)
    },
    [repository, tags, captureDeleteUndo, removeDeletedTagIdsFromSelection],
  )

  const refreshAfterBulkMutation = useCallback(async () => {
    setDeleteUndo(null)
    const [loadedNotes, loadedTags] = await Promise.all([
      repository.getAllNotes(),
      repository.getAllTags(),
    ])
    setNotes(loadedNotes)
    setTags(loadedTags)
    if (repository instanceof ByosNoteRepository) {
      setHasPendingChanges(repository.hasPendingChanges())
    }
    setError(null)
  }, [repository])

  const bulkAddTag = useCallback(
    async (noteIds: string[], tagName: string) => {
      await repository.bulkAddTag(noteIds, tagName)
      await refreshAfterBulkMutation()
    },
    [repository, refreshAfterBulkMutation],
  )

  const bulkRemoveTag = useCallback(
    async (noteIds: string[], tagName: string) => {
      await repository.bulkRemoveTag(noteIds, tagName)
      await refreshAfterBulkMutation()
    },
    [repository, refreshAfterBulkMutation],
  )

  const bulkUpdateColor = useCallback(
    async (noteIds: string[], color: NoteColor) => {
      await repository.bulkUpdateColor(noteIds, color)
      await refreshAfterBulkMutation()
    },
    [repository, refreshAfterBulkMutation],
  )

  const bulkUpdatePinned = useCallback(
    async (noteIds: string[], isPinned: boolean) => {
      await repository.bulkUpdatePinned(noteIds, isPinned)
      await refreshAfterBulkMutation()
    },
    [repository, refreshAfterBulkMutation],
  )

  const bulkDeleteNotes = useCallback(
    async (noteIds: string[]) => {
      if (noteIds.length === 0) return
      const undo = await captureDeleteUndo(
        `${noteIds.length}件の付箋を削除しました`,
        noteIds,
      )
      await repository.bulkDeleteNotes(noteIds)
      await refreshAfterBulkMutation()
      setDeleteUndo(undo)
    },
    [repository, refreshAfterBulkMutation, captureDeleteUndo],
  )

  const updateNoteOrders = useCallback(
    async (group: 'pinned' | 'normal', orderedHeadIds: string[]) => {
      const updates = buildNoteOrderUpdates(group, orderedHeadIds)
      await repository.updateNoteOrders(updates)
      await refreshAfterBulkMutation()
    },
    [repository, refreshAfterBulkMutation],
  )

  const getImageBlob = useCallback(
    (imageId: string) => repository.getImageBlob(imageId),
    [repository],
  )

  const saveDeck = useCallback(
    async (input: {
      id?: string
      name: string
      conditions: DeckConditions
    }) => {
      const trimmedName = input.name.trim()
      if (!trimmedName) {
        throw new Error('デッキ名を入力してください')
      }
      const targetId = input.id ?? crypto.randomUUID()
      validateDeckLinks(
        targetId,
        input.conditions.includedDeckIds ?? [],
        input.conditions.excludedDeckIds ?? [],
        decks,
      )

      const nextDecks = buildNextDecksAfterSave(
        decks,
        targetId,
        trimmedName,
        input.conditions,
      )

      const saved = await repository.saveDecks(nextDecks)
      setDecks(saved)
      if (repository instanceof ByosNoteRepository) {
        setHasPendingChanges(repository.hasPendingChanges())
      }
      setError(null)
      return saved.find((d) => d.id === targetId) ?? null
    },
    [decks, repository],
  )

  const saveCurrentFiltersAsDeck = useCallback(
    async (name: string) => {
      const conditions = filterOptionsToDeckConditions(
        {
          selectedTagIds,
          excludedTagIds,
          untaggedOnly,
          excludeUntagged,
          searchQuery,
          mediaFilter,
          excludedMediaFilter,
          selectedColors,
          excludedColors,
          includedDeckIds,
          excludedDeckIds,
        },
        tags,
      )
      return saveDeck({ name, conditions })
    },
    [
      selectedTagIds,
      excludedTagIds,
      untaggedOnly,
      excludeUntagged,
      searchQuery,
      mediaFilter,
      excludedMediaFilter,
      selectedColors,
      excludedColors,
      includedDeckIds,
      excludedDeckIds,
      tags,
      saveDeck,
    ],
  )

  const deleteDeck = useCallback(
    async (deckId: string) => {
      const nextDecks = removeDeckReferences(decks, deckId).map((d, idx) => ({
        ...d,
        sort_order: idx,
      }))
      const saved = await repository.saveDecks(nextDecks)
      setDecks(saved)
      removeDeckIdFromSelection(deckId)
      if (repository instanceof ByosNoteRepository) {
        setHasPendingChanges(repository.hasPendingChanges())
      }
      setError(null)
    },
    [decks, repository, removeDeckIdFromSelection],
  )

  const moveDeckOrder = useCallback(
    async (deckId: string, direction: 'up' | 'down') => {
      const reindexed = buildReorderedDecks(sortedDecks, deckId, direction)
      if (!reindexed) return
      const saved = await repository.saveDecks(reindexed)
      setDecks(saved)
      if (repository instanceof ByosNoteRepository) {
        setHasPendingChanges(repository.hasPendingChanges())
      }
      setError(null)
    },
    [sortedDecks, repository],
  )

  return {
    notes,
    tags,
    tagConfigs,
    decks: sortedDecks,
    filteredNotes,
    chains,
    pinnedChains,
    normalChains,
    tagFacets,
    selectedTags,
    selectedTagIds,
    excludedTags,
    excludedTagIds,
    selectedDecks,
    excludedDecks,
    includedDeckIds,
    excludedDeckIds,
    untaggedOnly,
    excludeUntagged,
    untaggedCount,
    mediaFilter,
    excludedMediaFilter,
    selectedColors,
    excludedColors,
    searchQuery,
    isLoading,
    isCurrentRepositoryLoaded: loadedRepository === repository,
    isSyncing,
    hasPendingChanges,
    isByos,
    revision,
    lastSyncedAt,
    error,
    deleteUndo,
    undoDelete,
    dismissDeleteUndo,
    setSearchQuery,
    reload,
    selectTag,
    removeTag,
    excludeTag,
    removeExcludedTag,
    navigateBreadcrumb,
    selectUntagged,
    clearUntagged,
    selectExcludeUntagged,
    clearExcludeUntagged,
    toggleMediaFilter,
    excludeMediaFilter,
    clearMediaFilter,
    clearExcludedMediaFilter,
    toggleColorFilter,
    excludeColorFilter,
    removeColorFilter,
    removeExcludedColorFilter,
    clearFilters,
    toggleDeck,
    selectDeck,
    removeDeck,
    excludeDeck,
    removeExcludedDeck,
    saveDeck,
    saveCurrentFiltersAsDeck,
    deleteDeck,
    moveDeckOrder,
    syncFromRemote,
    checkRemoteUpdate,
    discardPendingChanges,
    pushPendingChanges,
    commitCreateNote,
    commitCreateLinkedNote,
    commitUpdateNote,
    commitDeleteNote,
    acceptRemoteConflict,
    pinTags,
    movePinnedTag,
    deleteTags,
    bulkAddTag,
    bulkRemoveTag,
    bulkUpdateColor,
    bulkUpdatePinned,
    bulkDeleteNotes,
    updateNoteOrders,
    getImageBlob,
  }
}
