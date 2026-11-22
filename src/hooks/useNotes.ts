import { useCallback, useEffect, useMemo, useState } from 'react'
import { RemoteAuthError } from '../byos'
import {
  extractTagFacets,
  filterNotes,
  movePinnedTagOrder,
  setTagsPinned,
  splitAndSortNoteChains,
} from '../domain'
import {
  ByosNoteRepository,
  LocalNoteRepository,
  type NoteRepository,
  type TransactionResult,
} from '../repositories'
import type {
  CreateNoteInput,
  Note,
  NoteColor,
  NoteSortBy,
  Tag,
  TagConfig,
  UpdateNoteInput,
} from '../types'

/**
 * 付箋・タグのメモリ内キャッシュ、動的タグドリルダウン、CRUD・同期トランザクションを提供するカスタムフック。
 */
export function useNotes(
  repository: NoteRepository,
  sortOptions?: { pinnedSortBy?: NoteSortBy; normalSortBy?: NoteSortBy },
) {
  const [notes, setNotes] = useState<Note[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [tagConfigs, setTagConfigs] = useState<TagConfig[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSyncing, setIsSyncing] = useState(false)
  const [hasPendingChanges, setHasPendingChanges] = useState(false)
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [revision, setRevision] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [untaggedOnly, setUntaggedOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const isByos = repository instanceof ByosNoteRepository

  const reload = useCallback(async () => {
    try {
      const [loadedNotes, loadedTags, loadedTagConfigs] = await Promise.all([
        repository.getAllNotes(),
        repository.getAllTags(),
        repository.getTagConfigs(),
      ])
      setNotes(loadedNotes)
      setTags(loadedTags)
      setTagConfigs(loadedTagConfigs)
      if (repository instanceof ByosNoteRepository) {
        setRevision(repository.getRevision())
        setHasPendingChanges(repository.hasPendingChanges())
      } else {
        setRevision(null)
        setHasPendingChanges(false)
      }
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'データの読み込みに失敗しました')
    } finally {
      setIsLoading(false)
    }
  }, [repository])

  const syncFromRemote = useCallback(
    async (force = false, options?: { silent?: boolean }) => {
      if (!(repository instanceof ByosNoteRepository)) return
      setIsSyncing(true)
      try {
        const result = await repository.syncFromRemote(force)
        if (result.updated) {
          setNotes(result.notes)
          setTags(result.tags)
          if (result.tagConfigs) {
            setTagConfigs(result.tagConfigs)
          }
        }
        setRevision(result.revision)
        setHasPendingChanges(result.hasPendingChanges)
        if (!result.hasPendingChanges) {
          setLastSyncedAt(new Date().toISOString())
        }
        setError(null)
      } catch (e) {
        if (!options?.silent || e instanceof RemoteAuthError) {
          setError(
            e instanceof Error ? e.message : 'リモート同期に失敗しました',
          )
        }
      } finally {
        setIsSyncing(false)
      }
    },
    [repository],
  )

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
    }
    void init()
    return () => {
      cancelled = true
    }
  }, [reload, syncFromRemote, repository])

  const filteredNotes = useMemo(
    () =>
      filterNotes(notes, {
        selectedTagIds,
        untaggedOnly,
        searchQuery,
      }),
    [notes, selectedTagIds, untaggedOnly, searchQuery],
  )

  const tagFacets = useMemo(
    () =>
      untaggedOnly
        ? []
        : extractTagFacets(filteredNotes, selectedTagIds, tagConfigs),
    [filteredNotes, selectedTagIds, untaggedOnly, tagConfigs],
  )

  const { pinnedChains, normalChains } = useMemo(
    () =>
      splitAndSortNoteChains(filteredNotes, {
        pinnedSortBy: sortOptions?.pinnedSortBy,
        normalSortBy: sortOptions?.normalSortBy,
      }),
    [filteredNotes, sortOptions?.pinnedSortBy, sortOptions?.normalSortBy],
  )

  const chains = useMemo(
    () => [...pinnedChains, ...normalChains],
    [pinnedChains, normalChains],
  )

  const selectedTags = useMemo(() => {
    const tagMap = new Map(tags.map((t) => [t.id, t]))
    return selectedTagIds
      .map((id) => tagMap.get(id))
      .filter((t): t is Tag => t !== undefined)
  }, [tags, selectedTagIds])

  const untaggedCount = useMemo(
    () => notes.filter((n) => n.tags.length === 0).length,
    [notes],
  )

  const selectTag = useCallback((tagId: string) => {
    setUntaggedOnly(false)
    setSelectedTagIds((prev) => (prev.includes(tagId) ? prev : [...prev, tagId]))
  }, [])

  const removeTag = useCallback((tagId: string) => {
    setSelectedTagIds((prev) => prev.filter((id) => id !== tagId))
  }, [])

  const navigateBreadcrumb = useCallback((index: number) => {
    setUntaggedOnly(false)
    if (index < 0) {
      setSelectedTagIds([])
    } else {
      setSelectedTagIds((prev) => prev.slice(0, index + 1))
    }
  }, [])

  const selectUntagged = useCallback(() => {
    setSelectedTagIds([])
    setUntaggedOnly(true)
  }, [])

  const clearFilters = useCallback(() => {
    setSelectedTagIds([])
    setUntaggedOnly(false)
  }, [])

  const applyCommittedResult = useCallback(
    (result: Extract<TransactionResult, { status: 'committed' }>) => {
      setNotes(result.notes)
      setTags(result.tags)
      if (result.tagConfigs) {
        setTagConfigs(result.tagConfigs)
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

  const commitCreateNote = useCallback(
    async (
      input: CreateNoteInput,
      baseRevision: string | null,
      options?: { forceOverwrite?: boolean },
    ): Promise<TransactionResult> => {
      if (repository instanceof ByosNoteRepository) {
        const { result } = await repository.commitCreateNote(
          input,
          baseRevision,
          options,
        )
        if (result.status === 'committed') {
          applyCommittedResult(result)
        }
        return result
      }

      await repository.createNote(input)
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

  const commitCreateLinkedNote = useCallback(
    async (
      parentId: string,
      input: CreateNoteInput,
      baseRevision: string | null,
      options?: { forceOverwrite?: boolean },
    ): Promise<TransactionResult> => {
      if (repository instanceof ByosNoteRepository) {
        const { result } = await repository.commitCreateLinkedNote(
          parentId,
          input,
          baseRevision,
          options,
        )
        if (result.status === 'committed') {
          applyCommittedResult(result)
        }
        return result
      }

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

  const commitUpdateNote = useCallback(
    async (
      id: string,
      input: UpdateNoteInput,
      baseRevision: string | null,
      options?: { forceOverwrite?: boolean },
    ): Promise<TransactionResult> => {
      if (repository instanceof ByosNoteRepository) {
        const result = await repository.commitUpdateNote(
          id,
          input,
          baseRevision,
          options,
        )
        if (result.status === 'committed') {
          applyCommittedResult(result)
        }
        return result
      }

      await repository.updateNote(id, input)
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

  const commitDeleteNote = useCallback(
    async (
      id: string,
      baseRevision: string | null,
      options?: { forceOverwrite?: boolean },
    ): Promise<TransactionResult> => {
      if (repository instanceof ByosNoteRepository) {
        const result = await repository.commitDeleteNote(
          id,
          baseRevision,
          options,
        )
        if (result.status === 'committed') {
          applyCommittedResult(result)
        }
        return result
      }

      await repository.deleteNote(id)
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

  const pushPendingChanges = useCallback(
    async (options?: { forceOverwrite?: boolean }): Promise<TransactionResult> => {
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
      const deletedKeys = new Set(
        tagNames.map((n) => n.trim().toLowerCase()).filter(Boolean),
      )
      const deletedIds = new Set(
        tags
          .filter((t) => deletedKeys.has(t.name.trim().toLowerCase()))
          .map((t) => t.id),
      )

      await repository.deleteTags(tagNames)
      const [loadedNotes, loadedTags, loadedTagConfigs] = await Promise.all([
        repository.getAllNotes(),
        repository.getAllTags(),
        repository.getTagConfigs(),
      ])
      setNotes(loadedNotes)
      setTags(loadedTags)
      setTagConfigs(loadedTagConfigs)

      if (deletedIds.size > 0) {
        setSelectedTagIds((prev) => prev.filter((id) => !deletedIds.has(id)))
      }
      if (repository instanceof ByosNoteRepository) {
        setHasPendingChanges(repository.hasPendingChanges())
      }
      setError(null)
    },
    [repository, tags],
  )

  const refreshAfterBulkMutation = useCallback(async () => {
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

  const bulkDeleteNotes = useCallback(
    async (noteIds: string[]) => {
      await repository.bulkDeleteNotes(noteIds)
      await refreshAfterBulkMutation()
    },
    [repository, refreshAfterBulkMutation],
  )

  const updateNoteOrders = useCallback(
    async (group: 'pinned' | 'normal', orderedHeadIds: string[]) => {
      const updates = orderedHeadIds.map((id, index) =>
        group === 'pinned'
          ? { id, pinned_sort_order: index }
          : { id, sort_order: index },
      )
      await repository.updateNoteOrders(updates)
      await refreshAfterBulkMutation()
    },
    [repository, refreshAfterBulkMutation],
  )

  const getImageBlob = useCallback(
    (imageId: string) => repository.getImageBlob(imageId),
    [repository],
  )

  return {
    notes,
    tags,
    tagConfigs,
    filteredNotes,
    chains,
    pinnedChains,
    normalChains,
    tagFacets,
    selectedTags,
    selectedTagIds,
    untaggedOnly,
    untaggedCount,
    searchQuery,
    isLoading,
    isSyncing,
    hasPendingChanges,
    isByos,
    revision,
    lastSyncedAt,
    error,
    setSearchQuery,
    selectTag,
    removeTag,
    navigateBreadcrumb,
    selectUntagged,
    clearFilters,
    syncFromRemote,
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
    bulkDeleteNotes,
    updateNoteOrders,
    getImageBlob,
  }
}
