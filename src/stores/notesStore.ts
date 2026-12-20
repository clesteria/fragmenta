import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  type Accessor,
} from 'solid-js'
import { createStore, reconcile, unwrap } from 'solid-js/store'
import { RemoteAuthError, RemotePartialSyncError } from '../byos'
import {
  DEFAULT_LOCALE,
  filterOptionsToDeckConditions,
  movePinnedTagOrder,
  removeDeckReferences,
  resolveLocalizedErrorMessage,
  setTagsPinned,
  validateDeckLinks,
  type Locale,
} from '../domain'
import {
  buildNextDecksAfterSave,
  buildNoteOrderUpdates,
  buildReorderedDecks,
  extractTargetImageIds,
  resolveDeletedTagIds,
} from '../hooks/noteStateUtils'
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
import { createFiltersStore } from './filtersStore'

export interface DeleteUndoState {
  label: string
  notes: Note[]
  tagConfigs: TagConfig[]
  decks?: Deck[]
  images: Array<{ id: string; blob: Blob }>
}

const UNDO_TIMEOUT_MS = 6000

export interface CreateNotesStoreOptions {
  repository: Accessor<NoteRepository>
  locale?: Accessor<Locale>
  sortOptions?: {
    pinnedSortBy?: Accessor<NoteSortBy | undefined>
    normalSortBy?: Accessor<NoteSortBy | undefined>
    bundleChains?: Accessor<boolean | undefined>
  }
  onWarning?: (message: string) => void
  onAuthExpired?: () => void
}

/**
 * 付箋・タグ・デッキの細粒度リアクティブキャッシュ（createStore + reconcile）と
 * CRUD・同期トランザクションを提供するストア。
 */
export function createNotesStore(options: CreateNotesStoreOptions) {
  const [data, setData] = createStore<{
    notes: Note[]
    tags: Tag[]
    tagConfigs: TagConfig[]
    decks: Deck[]
  }>({
    notes: [],
    tags: [],
    tagConfigs: [],
    decks: [],
  })

  const [rawNotes, setRawNotes] = createSignal<Note[]>([])
  const [rawTags, setRawTags] = createSignal<Tag[]>([])
  const [rawTagConfigs, setRawTagConfigs] = createSignal<TagConfig[]>([])
  const [rawDecks, setRawDecks] = createSignal<Deck[]>([])

  const setNotes = (next: Note[]) => {
    setRawNotes(next)
    setData('notes', reconcile(next, { key: 'id' }))
  }
  const setTags = (next: Tag[]) => {
    setRawTags(next)
    setData('tags', reconcile(next, { key: 'id' }))
    filters.pruneMissingTagIds(new Set(next.map((t) => t.id)))
  }
  const setTagConfigs = (next: TagConfig[]) => {
    setRawTagConfigs(next)
    setData('tagConfigs', reconcile(next, { key: 'name' }))
  }
  const setDecks = (next: Deck[]) => {
    setRawDecks(next)
    setData('decks', reconcile(next, { key: 'id' }))
  }

  const [isLoading, setIsLoading] = createSignal(true)
  const [loadedRepository, setLoadedRepository] =
    createSignal<NoteRepository | null>(null)
  const [isSyncing, setIsSyncing] = createSignal(false)
  const [hasPendingChanges, setHasPendingChanges] = createSignal(false)
  const [lastSyncedAt, setLastSyncedAt] = createSignal<string | null>(null)
  const [revision, setRevision] = createSignal<string | null>(null)
  const [error, setError] = createSignal<string | null>(null)
  const [deleteUndo, setDeleteUndo] = createSignal<DeleteUndoState | null>(null)

  const isByos = createMemo(
    () => options.repository() instanceof ByosNoteRepository,
  )
  const isCurrentRepositoryLoaded = createMemo(
    () => loadedRepository() === options.repository(),
  )

  const filters = createFiltersStore({
    notes: rawNotes,
    tags: rawTags,
    tagConfigs: rawTagConfigs,
    decks: rawDecks,
    resetKey: options.repository,
    sortOptions: options.sortOptions,
  })

  const flushRepairWarnings = (repo: NoteRepository) => {
    const warnings = repo.consumeRepairWarnings?.()
    if (!warnings || warnings.length === 0) return
    for (const msg of warnings) {
      options.onWarning?.(msg)
    }
  }

  // Undo トーストの自動消滅タイマー
  createEffect(() => {
    const undo = deleteUndo()
    if (!undo || typeof window === 'undefined') return
    const timer = window.setTimeout(() => {
      setDeleteUndo(null)
    }, UNDO_TIMEOUT_MS)
    onCleanup(() => window.clearTimeout(timer))
  })

  const captureDeleteUndo = async (
    label: string,
    targetNoteIds?: string[],
  ): Promise<DeleteUndoState> => {
    const repo = options.repository()
    const rawNotes = unwrap(data.notes)
    const rawTagConfigs = unwrap(data.tagConfigs)
    const rawDecks = unwrap(data.decks)
    const images: Array<{ id: string; blob: Blob }> = []
    const imageIds = extractTargetImageIds(rawNotes, targetNoteIds)
    if (imageIds.length > 0) {
      const fetched = await Promise.all(
        imageIds.map(async (id) => {
          const blob = await repo.getImageBlob(id)
          return blob ? { id, blob } : null
        }),
      )
      for (const item of fetched) {
        if (item) images.push(item)
      }
    }
    return {
      label,
      notes: structuredClone(rawNotes),
      tagConfigs: structuredClone(rawTagConfigs),
      decks: structuredClone(rawDecks),
      images,
    }
  }

  const dismissDeleteUndo = () => {
    setDeleteUndo(null)
  }

  const reload = async (targetRepo = options.repository()) => {
    try {
      const [loadedNotes, loadedTags, loadedTagConfigs, loadedDecks] =
        await Promise.all([
          targetRepo.getAllNotes(),
          targetRepo.getAllTags(),
          targetRepo.getTagConfigs(),
          targetRepo.getDecks(),
        ])
      if (options.repository() !== targetRepo) return
      setNotes(loadedNotes)
      setTags(loadedTags)
      setTagConfigs(loadedTagConfigs)
      setDecks(loadedDecks)
      if (targetRepo instanceof ByosNoteRepository) {
        setRevision(targetRepo.getRevision())
        setHasPendingChanges(targetRepo.hasPendingChanges())
      } else {
        setRevision(null)
        setHasPendingChanges(false)
      }
      setError(null)
      flushRepairWarnings(targetRepo)
    } catch (e) {
      if (options.repository() !== targetRepo) return
      setError(
        resolveLocalizedErrorMessage(e, options.locale?.() ?? DEFAULT_LOCALE, {
          en: 'Failed to load data',
          ja: 'データの読み込みに失敗しました',
        }),
      )
    } finally {
      if (options.repository() === targetRepo) {
        setIsLoading(false)
      }
    }
  }

  const undoDelete = async () => {
    const target = deleteUndo()
    if (!target) return
    const repo = options.repository()
    setDeleteUndo(null)
    await repo.restoreSnapshot({
      notes: target.notes,
      tagConfigs: target.tagConfigs,
      decks: target.decks,
      images: target.images,
    })
    await reload(repo)
  }

  let inFlightSync: {
    repo: NoteRepository
    force: boolean
    promise: Promise<void>
  } | null = null

  const syncFromRemote = async (
    force = false,
    syncOptions?: { silent?: boolean },
  ) => {
    const repo = options.repository()
    if (!(repo instanceof ByosNoteRepository)) return

    const runSync = async () => {
      const result = await repo.syncFromRemote(force)
      if (options.repository() !== repo) return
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
      flushRepairWarnings(repo)
    }

    setIsSyncing(true)
    try {
      // 初期化時のバックグラウンド同期進行中に手動同期が呼ばれた場合など、同一条件の重複実行を合流させる
      if (
        inFlightSync &&
        inFlightSync.repo === repo &&
        (!force || inFlightSync.force)
      ) {
        await inFlightSync.promise
      } else {
        const promise = runSync()
        inFlightSync = { repo, force, promise }
        try {
          await promise
        } finally {
          if (inFlightSync?.promise === promise) {
            inFlightSync = null
          }
        }
      }
    } catch (e) {
      if (e instanceof RemoteAuthError) {
        options.onAuthExpired?.()
      }
      if (!syncOptions?.silent || e instanceof RemoteAuthError) {
        setError(
          resolveLocalizedErrorMessage(
            e,
            options.locale?.() ?? DEFAULT_LOCALE,
            {
              en: 'Failed to sync with remote',
              ja: 'リモートとの同期に失敗しました',
            },
          ),
        )
      }
    } finally {
      if (!inFlightSync) {
        setIsSyncing(false)
      }
    }
  }

  const checkRemoteUpdate = async (): Promise<boolean> => {
    const repo = options.repository()
    if (!(repo instanceof ByosNoteRepository)) return false
    try {
      return await repo.checkRemoteUpdate()
    } catch (e) {
      if (e instanceof RemoteAuthError) {
        options.onAuthExpired?.()
        setError(
          resolveLocalizedErrorMessage(e, options.locale?.() ?? DEFAULT_LOCALE),
        )
      }
      return false
    }
  }

  const discardPendingChanges = async () => {
    const repo = options.repository()
    if (!(repo instanceof ByosNoteRepository)) return
    setIsSyncing(true)
    try {
      const result = await repo.discardPendingChanges()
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
      flushRepairWarnings(repo)
    } catch (e) {
      setError(
        resolveLocalizedErrorMessage(e, options.locale?.() ?? DEFAULT_LOCALE, {
          en: 'Failed to discard unsynced changes and reload',
          ja: '未同期変更の破棄と再読み込みに失敗しました',
        }),
      )
    } finally {
      setIsSyncing(false)
    }
  }

  // リポジトリ変更時の初期ロード＋バックグラウンド同期
  createEffect(() => {
    const repo = options.repository()
    setDeleteUndo(null)
    let cancelled = false
    const init = async () => {
      setIsLoading(true)
      await reload(repo)
      if (
        !cancelled &&
        repo instanceof ByosNoteRepository &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        await syncFromRemote(false, { silent: true })
      }
      if (!cancelled && options.repository() === repo) {
        setLoadedRepository(repo)
      }
    }
    void init()
    onCleanup(() => {
      cancelled = true
    })
  })

  const applyCommittedResult = (
    repo: NoteRepository,
    result: Extract<TransactionResult, { status: 'committed' }>,
  ) => {
    setNotes(result.notes)
    setTags(result.tags)
    if (result.tagConfigs) {
      setTagConfigs(result.tagConfigs)
    }
    if (result.decks) {
      setDecks(result.decks)
    }
    setRevision(result.revision)
    if (repo instanceof ByosNoteRepository) {
      setHasPendingChanges(repo.hasPendingChanges())
      if (!repo.hasPendingChanges()) {
        setLastSyncedAt(new Date().toISOString())
      }
    } else {
      setHasPendingChanges(false)
      setLastSyncedAt(new Date().toISOString())
    }
    setError(null)
  }

  const runNoteTransaction = async (
    byosAction: (repo: ByosNoteRepository) => Promise<TransactionResult>,
    localAction: (repo: NoteRepository) => Promise<void>,
  ): Promise<TransactionResult> => {
    const repo = options.repository()
    setDeleteUndo(null)
    if (repo instanceof ByosNoteRepository) {
      const result = await byosAction(repo)
      if (result.status === 'committed') {
        applyCommittedResult(repo, result)
      }
      return result
    }

    await localAction(repo)
    const [loadedNotes, loadedTags, loadedTagConfigs] = await Promise.all([
      repo.getAllNotes(),
      repo.getAllTags(),
      repo.getTagConfigs(),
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
  }

  const commitCreateNote = (
    input: CreateNoteInput,
    baseRevision: string | null,
    txOptions?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> =>
    runNoteTransaction(
      async (repo) => {
        const { result } = await repo.commitCreateNote(
          input,
          baseRevision,
          txOptions,
        )
        return result
      },
      async (repo) => {
        await repo.createNote(input)
      },
    )

  const commitCreateLinkedNote = (
    parentId: string,
    input: CreateNoteInput,
    baseRevision: string | null,
    txOptions?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> =>
    runNoteTransaction(
      async (repo) => {
        const { result } = await repo.commitCreateLinkedNote(
          parentId,
          input,
          baseRevision,
          txOptions,
        )
        return result
      },
      async (repo) => {
        if (repo instanceof LocalNoteRepository) {
          await repo.createLinkedNote(parentId, input)
        } else {
          const created = await repo.createNote(input)
          const all = await repo.getAllNotes()
          const parent = all.find((n) => n.id === parentId)
          if (parent) {
            await repo.updateNote(parentId, {
              next_note_ids: [...parent.next_note_ids, created.id],
            })
          }
        }
      },
    )

  const commitUpdateNote = (
    id: string,
    input: UpdateNoteInput,
    baseRevision: string | null,
    txOptions?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> =>
    runNoteTransaction(
      (repo) => repo.commitUpdateNote(id, input, baseRevision, txOptions),
      async (repo) => {
        await repo.updateNote(id, input)
      },
    )

  const commitDeleteNote = async (
    id: string,
    baseRevision: string | null,
    txOptions?: { forceOverwrite?: boolean },
  ): Promise<TransactionResult> => {
    const undo = await captureDeleteUndo('Card deleted', [id])
    const res = await runNoteTransaction(
      (repo) => repo.commitDeleteNote(id, baseRevision, txOptions),
      (repo) => repo.deleteNote(id),
    )
    if (res.status === 'committed') {
      setDeleteUndo(undo)
    }
    return res
  }

  const pushPendingChanges = async (pushOptions?: {
    forceOverwrite?: boolean
  }): Promise<TransactionResult> => {
    const repo = options.repository()
    if (!(repo instanceof ByosNoteRepository)) {
      return {
        status: 'committed',
        notes: unwrap(data.notes),
        tags: unwrap(data.tags),
        revision: null,
      }
    }
    setIsSyncing(true)
    try {
      const result = await repo.pushPendingChanges(pushOptions)
      if (result.status === 'committed') {
        applyCommittedResult(repo, result)
      }
      return result
    } catch (e) {
      if (e instanceof RemoteAuthError) {
        options.onAuthExpired?.()
      }
      if (e instanceof RemotePartialSyncError) {
        setRevision(e.updatedRevision)
        setHasPendingChanges(true)
      }
      const message = resolveLocalizedErrorMessage(
        e,
        options.locale?.() ?? DEFAULT_LOCALE,
        {
          en: 'Failed to sync to remote',
          ja: 'リモートへの同期に失敗しました',
        },
      )
      setError(message)
      throw e
    } finally {
      setIsSyncing(false)
    }
  }

  const acceptRemoteConflict = async (
    remoteNotes: Note[],
    remoteTags: Tag[],
    remoteRevision: string | null,
  ) => {
    const repo = options.repository()
    if (repo instanceof ByosNoteRepository) {
      await repo.acceptRemoteSnapshot(remoteNotes, remoteRevision)
    }
    setNotes(remoteNotes)
    setTags(remoteTags)
    setRevision(remoteRevision)
    setHasPendingChanges(false)
    setLastSyncedAt(new Date().toISOString())
    setError(null)
  }

  const pinTags = async (tagNames: string[], pinned: boolean) => {
    const repo = options.repository()
    const next = setTagsPinned(unwrap(data.tagConfigs), tagNames, pinned)
    const saved = await repo.saveTagConfigs(next)
    setTagConfigs(saved)
    if (repo instanceof ByosNoteRepository) {
      setHasPendingChanges(repo.hasPendingChanges())
    }
    setError(null)
  }

  const movePinnedTag = async (tagName: string, direction: 'up' | 'down') => {
    const repo = options.repository()
    const next = movePinnedTagOrder(unwrap(data.tagConfigs), tagName, direction)
    const saved = await repo.saveTagConfigs(next)
    setTagConfigs(saved)
    if (repo instanceof ByosNoteRepository) {
      setHasPendingChanges(repo.hasPendingChanges())
    }
    setError(null)
  }

  const deleteTags = async (tagNames: string[]) => {
    const repo = options.repository()
    const label =
      tagNames.length === 1
        ? `Deleted tag "${tagNames[0]}"`
        : `Deleted ${tagNames.length} tags`
    const undo = await captureDeleteUndo(label)
    const deletedIds = resolveDeletedTagIds(unwrap(data.tags), tagNames)

    await repo.deleteTags(tagNames)
    const [loadedNotes, loadedTags, loadedTagConfigs, loadedDecks] =
      await Promise.all([
        repo.getAllNotes(),
        repo.getAllTags(),
        repo.getTagConfigs(),
        repo.getDecks(),
      ])
    if (options.repository() !== repo) return
    setNotes(loadedNotes)
    setTags(loadedTags)
    setTagConfigs(loadedTagConfigs)
    setDecks(loadedDecks)

    filters.removeDeletedTagIdsFromSelection(deletedIds)
    if (repo instanceof ByosNoteRepository) {
      setHasPendingChanges(repo.hasPendingChanges())
    }
    setError(null)
    setDeleteUndo(undo)
  }

  const renameTag = async (oldName: string, newName: string) => {
    const trimmedOld = oldName.trim()
    const trimmedNew = newName.trim()
    if (!trimmedOld || !trimmedNew || trimmedOld === trimmedNew) return

    const repo = options.repository()
    const oldKey = trimmedOld.toLowerCase()
    const oldTag = unwrap(data.tags).find(
      (t) => t.name.trim().toLowerCase() === oldKey,
    )

    await repo.renameTag(trimmedOld, trimmedNew)
    const [loadedNotes, loadedTags, loadedTagConfigs, loadedDecks] =
      await Promise.all([
        repo.getAllNotes(),
        repo.getAllTags(),
        repo.getTagConfigs(),
        repo.getDecks(),
      ])
    if (options.repository() !== repo) return

    setNotes(loadedNotes)
    setTags(loadedTags)
    setTagConfigs(loadedTagConfigs)
    setDecks(loadedDecks)

    const newKey = trimmedNew.toLowerCase()
    const targetTag = loadedTags.find(
      (t) => t.name.trim().toLowerCase() === newKey,
    )
    if (oldTag && targetTag) {
      filters.replaceTagIdInSelection(oldTag.id, targetTag.id)
    }
    filters.pruneMissingTagIds(new Set(loadedTags.map((t) => t.id)))
    setDeleteUndo(null)

    if (repo instanceof ByosNoteRepository) {
      setHasPendingChanges(repo.hasPendingChanges())
    }
    setError(null)
  }

  const refreshAfterBulkMutation = async (repo: NoteRepository) => {
    setDeleteUndo(null)
    const [loadedNotes, loadedTags] = await Promise.all([
      repo.getAllNotes(),
      repo.getAllTags(),
    ])
    setNotes(loadedNotes)
    setTags(loadedTags)
    if (repo instanceof ByosNoteRepository) {
      setHasPendingChanges(repo.hasPendingChanges())
    }
    setError(null)
  }

  const bulkAddTag = async (noteIds: string[], tagName: string) => {
    const repo = options.repository()
    await repo.bulkAddTag(noteIds, tagName)
    await refreshAfterBulkMutation(repo)
  }

  const bulkRemoveTag = async (noteIds: string[], tagName: string) => {
    const repo = options.repository()
    await repo.bulkRemoveTag(noteIds, tagName)
    await refreshAfterBulkMutation(repo)
  }

  const bulkUpdateColor = async (noteIds: string[], color: NoteColor) => {
    const repo = options.repository()
    await repo.bulkUpdateColor(noteIds, color)
    await refreshAfterBulkMutation(repo)
  }

  const bulkUpdatePinned = async (noteIds: string[], isPinned: boolean) => {
    const repo = options.repository()
    await repo.bulkUpdatePinned(noteIds, isPinned)
    await refreshAfterBulkMutation(repo)
  }

  const bulkDeleteNotes = async (noteIds: string[]) => {
    if (noteIds.length === 0) return
    const repo = options.repository()
    const undo = await captureDeleteUndo(
      `${noteIds.length} cards deleted`,
      noteIds,
    )
    await repo.bulkDeleteNotes(noteIds)
    await refreshAfterBulkMutation(repo)
    setDeleteUndo(undo)
  }

  const updateNoteOrders = async (
    group: 'pinned' | 'normal',
    orderedHeadIds: string[],
  ) => {
    const repo = options.repository()
    const updates = buildNoteOrderUpdates(group, orderedHeadIds)
    await repo.updateNoteOrders(updates)
    await refreshAfterBulkMutation(repo)
  }

  const getImageBlob = (imageId: string) =>
    options.repository().getImageBlob(imageId)

  const saveDeck = async (input: {
    id?: string
    name: string
    conditions: DeckConditions
  }) => {
    const trimmedName = input.name.trim()
    if (!trimmedName) {
      throw new Error('Please enter a deck name')
    }
    const repo = options.repository()
    const rawDecks = unwrap(data.decks)
    const targetId = input.id ?? crypto.randomUUID()
    validateDeckLinks(
      targetId,
      input.conditions.includedDeckIds ?? [],
      input.conditions.excludedDeckIds ?? [],
      rawDecks,
    )

    const nextDecks = buildNextDecksAfterSave(
      rawDecks,
      targetId,
      trimmedName,
      input.conditions,
    )

    const saved = await repo.saveDecks(nextDecks)
    setDecks(saved)
    if (repo instanceof ByosNoteRepository) {
      setHasPendingChanges(repo.hasPendingChanges())
    }
    setError(null)
    return saved.find((d) => d.id === targetId) ?? null
  }

  const saveCurrentFiltersAsDeck = async (name: string) => {
    const conditions = filterOptionsToDeckConditions(
      {
        selectedTagIds: filters.selectedTagIds(),
        excludedTagIds: filters.excludedTagIds(),
        untaggedOnly: filters.untaggedOnly(),
        excludeUntagged: filters.excludeUntagged(),
        pinnedOnly: filters.pinnedOnly(),
        excludePinned: filters.excludePinned(),
        chainedOnly: filters.chainedOnly(),
        excludeChained: filters.excludeChained(),
        searchQuery: filters.searchQuery(),
        mediaFilter: filters.mediaFilter(),
        excludedMediaFilter: filters.excludedMediaFilter(),
        selectedColors: filters.selectedColors(),
        excludedColors: filters.excludedColors(),
        includedDeckIds: filters.includedDeckIds(),
        excludedDeckIds: filters.excludedDeckIds(),
      },
      unwrap(data.tags),
    )
    return saveDeck({ name, conditions })
  }

  const deleteDeck = async (deckId: string) => {
    const repo = options.repository()
    const nextDecks = removeDeckReferences(unwrap(data.decks), deckId).map(
      (d, idx) => ({
        ...d,
        sort_order: idx,
      }),
    )
    const saved = await repo.saveDecks(nextDecks)
    setDecks(saved)
    filters.removeDeckIdFromSelection(deckId)
    if (repo instanceof ByosNoteRepository) {
      setHasPendingChanges(repo.hasPendingChanges())
    }
    setError(null)
  }

  const moveDeckOrder = async (deckId: string, direction: 'up' | 'down') => {
    const repo = options.repository()
    const reindexed = buildReorderedDecks(
      filters.sortedDecks(),
      deckId,
      direction,
    )
    if (!reindexed) return
    const saved = await repo.saveDecks(reindexed)
    setDecks(saved)
    if (repo instanceof ByosNoteRepository) {
      setHasPendingChanges(repo.hasPendingChanges())
    }
    setError(null)
  }

  const markPendingChanges = () => {
    const repo = options.repository()
    if (repo instanceof ByosNoteRepository) {
      repo.markPendingChanges()
      setHasPendingChanges(true)
    }
  }

  return {
    notes: () => data.notes,
    tags: () => data.tags,
    tagConfigs: () => data.tagConfigs,
    decks: filters.sortedDecks,
    filteredNotes: filters.filteredNotes,
    chains: filters.chains,
    pinnedChains: filters.pinnedChains,
    normalChains: filters.normalChains,
    tagFacets: filters.tagFacets,
    selectedTags: filters.selectedTags,
    selectedTagIds: filters.selectedTagIds,
    excludedTags: filters.excludedTags,
    excludedTagIds: filters.excludedTagIds,
    selectedDecks: filters.selectedDecks,
    excludedDecks: filters.excludedDecks,
    includedDeckIds: filters.includedDeckIds,
    excludedDeckIds: filters.excludedDeckIds,
    untaggedOnly: filters.untaggedOnly,
    excludeUntagged: filters.excludeUntagged,
    untaggedCount: filters.untaggedCount,
    pinnedOnly: filters.pinnedOnly,
    excludePinned: filters.excludePinned,
    pinnedCount: filters.pinnedCount,
    chainedOnly: filters.chainedOnly,
    excludeChained: filters.excludeChained,
    imageCount: filters.imageCount,
    chainedCount: filters.chainedCount,
    mediaFilter: filters.mediaFilter,
    excludedMediaFilter: filters.excludedMediaFilter,
    selectedColors: filters.selectedColors,
    excludedColors: filters.excludedColors,
    searchQuery: filters.searchQuery,
    isLoading,
    isCurrentRepositoryLoaded,
    isSyncing,
    hasPendingChanges,
    isByos,
    revision,
    lastSyncedAt,
    error,
    deleteUndo,
    undoDelete,
    dismissDeleteUndo,
    setSearchQuery: filters.setSearchQuery,
    reload,
    selectTag: filters.selectTag,
    removeTag: filters.removeTag,
    excludeTag: filters.excludeTag,
    removeExcludedTag: filters.removeExcludedTag,
    navigateBreadcrumb: filters.navigateBreadcrumb,
    selectUntagged: filters.selectUntagged,
    clearUntagged: filters.clearUntagged,
    selectExcludeUntagged: filters.selectExcludeUntagged,
    clearExcludeUntagged: filters.clearExcludeUntagged,
    selectPinned: filters.selectPinned,
    clearPinned: filters.clearPinned,
    selectExcludePinned: filters.selectExcludePinned,
    clearExcludePinned: filters.clearExcludePinned,
    selectImage: filters.selectImage,
    excludeImage: filters.excludeImage,
    selectChained: filters.selectChained,
    clearChained: filters.clearChained,
    selectExcludeChained: filters.selectExcludeChained,
    clearExcludeChained: filters.clearExcludeChained,
    clearMediaFilter: filters.clearMediaFilter,
    clearExcludedMediaFilter: filters.clearExcludedMediaFilter,
    toggleColorFilter: filters.toggleColorFilter,
    excludeColorFilter: filters.excludeColorFilter,
    removeColorFilter: filters.removeColorFilter,
    removeExcludedColorFilter: filters.removeExcludedColorFilter,
    clearFilters: filters.clearFilters,
    filterUndo: filters.filterUndo,
    undoClearFilters: filters.undoClearFilters,
    dismissFilterUndo: filters.dismissFilterUndo,
    toggleDeck: filters.toggleDeck,
    selectDeck: filters.selectDeck,
    removeDeck: filters.removeDeck,
    excludeDeck: filters.excludeDeck,
    removeExcludedDeck: filters.removeExcludedDeck,
    saveDeck,
    saveCurrentFiltersAsDeck,
    deleteDeck,
    moveDeckOrder,
    syncFromRemote,
    checkRemoteUpdate,
    discardPendingChanges,
    pushPendingChanges,
    markPendingChanges,
    commitCreateNote,
    commitCreateLinkedNote,
    commitUpdateNote,
    commitDeleteNote,
    acceptRemoteConflict,
    pinTags,
    movePinnedTag,
    deleteTags,
    renameTag,
    bulkAddTag,
    bulkRemoveTag,
    bulkUpdateColor,
    bulkUpdatePinned,
    bulkDeleteNotes,
    updateNoteOrders,
    getImageBlob,
  }
}

export type NotesStore = ReturnType<typeof createNotesStore>
