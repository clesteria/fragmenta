import {
  createComputed,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  type Accessor,
} from 'solid-js'
import {
  collectLinkedNoteIds,
  deduplicateIds,
  extractTagFacets,
  filterNotes,
  getMatchingDeckIds,
  splitAndSortNoteChains,
  type MediaFilter,
} from '../domain'
import { sortDecksByOrder } from '../hooks/noteStateUtils'
import type { Deck, Note, NoteColor, NoteSortBy, Tag } from '../types'

const FILTER_UNDO_TIMEOUT_MS = 6000

export interface FilterUndoSnapshot {
  selectedTagIds: string[]
  excludedTagIds: string[]
  includedDeckIds: string[]
  excludedDeckIds: string[]
  untaggedOnly: boolean
  excludeUntagged: boolean
  pinnedOnly: boolean
  excludePinned: boolean
  chainedOnly: boolean
  excludeChained: boolean
  mediaFilter: MediaFilter | null
  excludedMediaFilter: MediaFilter | null
  selectedColors: NoteColor[]
  excludedColors: NoteColor[]
  searchQuery: string
}

export interface CreateFiltersStoreParams {
  notes: Accessor<readonly Note[]>
  tags: Accessor<readonly Tag[]>
  decks: Accessor<readonly Deck[]>
  resetKey: Accessor<unknown>
  sortOptions?: {
    sortBy?: Accessor<NoteSortBy | undefined>
    bundleChains?: Accessor<boolean | undefined>
  }
}

/**
 * 付箋一覧のフィルタリング・ファセット集計・連鎖グループソート状態を管理するストア。
 */
export function createFiltersStore(params: CreateFiltersStoreParams) {
  const [selectedTagIds, setSelectedTagIds] = createSignal<string[]>([])
  const [excludedTagIds, setExcludedTagIds] = createSignal<string[]>([])
  const [includedDeckIds, setIncludedDeckIds] = createSignal<string[]>([])
  const [excludedDeckIds, setExcludedDeckIds] = createSignal<string[]>([])
  const [untaggedOnly, setUntaggedOnly] = createSignal(false)
  const [excludeUntagged, setExcludeUntagged] = createSignal(false)
  const [pinnedOnly, setPinnedOnly] = createSignal(false)
  const [excludePinned, setExcludePinned] = createSignal(false)
  const [chainedOnly, setChainedOnly] = createSignal(false)
  const [excludeChained, setExcludeChained] = createSignal(false)
  const [mediaFilter, setMediaFilter] = createSignal<MediaFilter | null>(null)
  const [excludedMediaFilter, setExcludedMediaFilter] =
    createSignal<MediaFilter | null>(null)
  const [selectedColors, setSelectedColors] = createSignal<NoteColor[]>([])
  const [excludedColors, setExcludedColors] = createSignal<NoteColor[]>([])
  const [searchQuery, setSearchQuery] = createSignal('')
  const [filterUndo, setFilterUndo] = createSignal<FilterUndoSnapshot | null>(
    null,
  )

  createEffect(() => {
    const undo = filterUndo()
    if (!undo) return
    const timer = globalThis.setTimeout(() => {
      setFilterUndo(null)
    }, FILTER_UNDO_TIMEOUT_MS)
    onCleanup(() => globalThis.clearTimeout(timer))
  })

  let prevResetKey = params.resetKey()
  createComputed(() => {
    const nextResetKey = params.resetKey()
    if (nextResetKey !== prevResetKey) {
      prevResetKey = nextResetKey
      setFilterUndo(null)
      setSelectedTagIds([])
      setExcludedTagIds([])
      setIncludedDeckIds([])
      setExcludedDeckIds([])
      setUntaggedOnly(false)
      setExcludeUntagged(false)
      setPinnedOnly(false)
      setExcludePinned(false)
      setChainedOnly(false)
      setExcludeChained(false)
      setMediaFilter(null)
      setExcludedMediaFilter(null)
      setSelectedColors([])
      setExcludedColors([])
      setSearchQuery('')
    }
  })

  const sortedDecks = createMemo(() => sortDecksByOrder([...params.decks()]))

  const filteredNotes = createMemo(() =>
    filterNotes([...params.notes()], {
      selectedTagIds: selectedTagIds(),
      excludedTagIds: excludedTagIds(),
      untaggedOnly: untaggedOnly(),
      excludeUntagged: excludeUntagged(),
      pinnedOnly: pinnedOnly(),
      excludePinned: excludePinned(),
      chainedOnly: chainedOnly(),
      excludeChained: excludeChained(),
      searchQuery: searchQuery(),
      mediaFilter: mediaFilter(),
      excludedMediaFilter: excludedMediaFilter(),
      selectedColors: selectedColors(),
      excludedColors: excludedColors(),
      includedDeckIds: includedDeckIds(),
      excludedDeckIds: excludedDeckIds(),
      decks: [...params.decks()],
    }),
  )

  const tagFacets = createMemo(() =>
    untaggedOnly()
      ? []
      : extractTagFacets(filteredNotes(), selectedTagIds(), excludedTagIds()),
  )

  const chainGroups = createMemo(() =>
    splitAndSortNoteChains(filteredNotes(), {
      sortBy: params.sortOptions?.sortBy?.(),
      bundleChains: params.sortOptions?.bundleChains?.(),
    }),
  )

  const isFilteredSubset = createMemo(
    () => filteredNotes().length < params.notes().length,
  )

  const hasActiveFilters = createMemo(
    () =>
      searchQuery().trim().length > 0 ||
      includedDeckIds().length > 0 ||
      excludedDeckIds().length > 0 ||
      untaggedOnly() ||
      excludeUntagged() ||
      pinnedOnly() ||
      excludePinned() ||
      chainedOnly() ||
      excludeChained() ||
      mediaFilter() !== null ||
      excludedMediaFilter() !== null ||
      selectedColors().length > 0 ||
      excludedColors().length > 0 ||
      selectedTagIds().length > 0 ||
      excludedTagIds().length > 0,
  )

  const matchingDeckIds = createMemo(() =>
    hasActiveFilters()
      ? getMatchingDeckIds(filteredNotes(), params.notes(), params.decks())
      : null,
  )

  const chains = createMemo(() => [
    ...chainGroups().pinnedChains,
    ...chainGroups().normalChains,
  ])

  const selectedTags = createMemo(() => {
    const tagMap = new Map(params.tags().map((t) => [t.id, t]))
    return selectedTagIds()
      .map((id) => tagMap.get(id))
      .filter((t): t is Tag => t !== undefined)
  })

  const excludedTags = createMemo(() => {
    const tagMap = new Map(params.tags().map((t) => [t.id, t]))
    return excludedTagIds()
      .map((id) => tagMap.get(id))
      .filter((t): t is Tag => t !== undefined)
  })

  const selectedDecks = createMemo(() => {
    const deckMap = new Map(params.decks().map((d) => [d.id, d]))
    return includedDeckIds()
      .map((id) => deckMap.get(id))
      .filter((d): d is Deck => d !== undefined)
  })

  const excludedDecks = createMemo(() => {
    const deckMap = new Map(params.decks().map((d) => [d.id, d]))
    return excludedDeckIds()
      .map((id) => deckMap.get(id))
      .filter((d): d is Deck => d !== undefined)
  })

  const untaggedCount = createMemo(
    () => params.notes().filter((n) => n.tags.length === 0).length,
  )

  const pinnedCount = createMemo(
    () => params.notes().filter((n) => Boolean(n.is_pinned)).length,
  )

  const imageCount = createMemo(
    () => params.notes().filter((n) => Boolean(n.image_id)).length,
  )

  const chainedCount = createMemo(
    () => collectLinkedNoteIds([...params.notes()]).size,
  )

  const selectTag = (tagId: string) => {
    setUntaggedOnly(false)
    setExcludedTagIds((prev) => prev.filter((id) => id !== tagId))
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev : [...prev, tagId],
    )
  }

  const removeTag = (tagId: string) => {
    setSelectedTagIds((prev) => prev.filter((id) => id !== tagId))
  }

  const excludeTag = (tagId: string) => {
    setSelectedTagIds((prev) => prev.filter((id) => id !== tagId))
    setExcludedTagIds((prev) =>
      prev.includes(tagId) ? prev : [...prev, tagId],
    )
  }

  const removeExcludedTag = (tagId: string) => {
    setExcludedTagIds((prev) => prev.filter((id) => id !== tagId))
  }

  const navigateBreadcrumb = (index: number) => {
    setUntaggedOnly(false)
    if (index < 0) {
      setSelectedTagIds([])
    } else {
      setSelectedTagIds((prev) => prev.slice(0, index + 1))
    }
  }

  const selectUntagged = () => {
    setSelectedTagIds([])
    setExcludeUntagged(false)
    setUntaggedOnly(true)
  }

  const clearUntagged = () => {
    setUntaggedOnly(false)
  }

  const selectExcludeUntagged = () => {
    setUntaggedOnly(false)
    setExcludeUntagged(true)
  }

  const clearExcludeUntagged = () => {
    setExcludeUntagged(false)
  }

  const selectPinned = () => {
    setExcludePinned(false)
    setPinnedOnly(true)
  }

  const clearPinned = () => {
    setPinnedOnly(false)
  }

  const selectExcludePinned = () => {
    setPinnedOnly(false)
    setExcludePinned(true)
  }

  const clearExcludePinned = () => {
    setExcludePinned(false)
  }

  const selectImage = () => {
    setExcludedMediaFilter(null)
    setMediaFilter('with_image')
  }

  const excludeImage = () => {
    setMediaFilter(null)
    setExcludedMediaFilter('with_image')
  }

  const selectChained = () => {
    setExcludeChained(false)
    setChainedOnly(true)
  }

  const clearChained = () => {
    setChainedOnly(false)
  }

  const selectExcludeChained = () => {
    setChainedOnly(false)
    setExcludeChained(true)
  }

  const clearExcludeChained = () => {
    setExcludeChained(false)
  }

  const clearMediaFilter = () => {
    setMediaFilter(null)
  }

  const clearExcludedMediaFilter = () => {
    setExcludedMediaFilter(null)
  }

  const toggleColorFilter = (color: NoteColor) => {
    if (selectedColors().includes(color) || excludedColors().includes(color)) {
      return
    }
    setSelectedColors((prev) => [...prev, color])
  }

  const excludeColorFilter = (color: NoteColor) => {
    if (selectedColors().includes(color) || excludedColors().includes(color)) {
      return
    }
    setExcludedColors((prev) => [...prev, color])
  }

  const removeColorFilter = (color: NoteColor) => {
    setSelectedColors((prev) => prev.filter((c) => c !== color))
  }

  const removeExcludedColorFilter = (color: NoteColor) => {
    setExcludedColors((prev) => prev.filter((c) => c !== color))
  }

  const clearFilters = (options?: {
    includeSearch?: boolean
    recordUndo?: boolean
  }) => {
    const includeSearch = options?.includeSearch ?? false
    const recordUndo = options?.recordUndo ?? false
    const hasAnyBreadcrumbFilter =
      selectedTagIds().length > 0 ||
      excludedTagIds().length > 0 ||
      includedDeckIds().length > 0 ||
      excludedDeckIds().length > 0 ||
      untaggedOnly() ||
      excludeUntagged() ||
      pinnedOnly() ||
      excludePinned() ||
      chainedOnly() ||
      excludeChained() ||
      mediaFilter() !== null ||
      excludedMediaFilter() !== null ||
      selectedColors().length > 0 ||
      excludedColors().length > 0
    const hasSearch = includeSearch && searchQuery().trim().length > 0

    if (recordUndo && (hasAnyBreadcrumbFilter || hasSearch)) {
      setFilterUndo({
        selectedTagIds: [...selectedTagIds()],
        excludedTagIds: [...excludedTagIds()],
        includedDeckIds: [...includedDeckIds()],
        excludedDeckIds: [...excludedDeckIds()],
        untaggedOnly: untaggedOnly(),
        excludeUntagged: excludeUntagged(),
        pinnedOnly: pinnedOnly(),
        excludePinned: excludePinned(),
        chainedOnly: chainedOnly(),
        excludeChained: excludeChained(),
        mediaFilter: mediaFilter(),
        excludedMediaFilter: excludedMediaFilter(),
        selectedColors: [...selectedColors()],
        excludedColors: [...excludedColors()],
        searchQuery: searchQuery(),
      })
    }

    setSelectedTagIds([])
    setExcludedTagIds([])
    setIncludedDeckIds([])
    setExcludedDeckIds([])
    setUntaggedOnly(false)
    setExcludeUntagged(false)
    setPinnedOnly(false)
    setExcludePinned(false)
    setChainedOnly(false)
    setExcludeChained(false)
    setMediaFilter(null)
    setExcludedMediaFilter(null)
    setSelectedColors([])
    setExcludedColors([])
    if (includeSearch) {
      setSearchQuery('')
    }
  }

  const undoClearFilters = () => {
    const undo = filterUndo()
    if (!undo) return
    setFilterUndo(null)
    setSelectedTagIds(undo.selectedTagIds)
    setExcludedTagIds(undo.excludedTagIds)
    setIncludedDeckIds(undo.includedDeckIds)
    setExcludedDeckIds(undo.excludedDeckIds)
    setUntaggedOnly(undo.untaggedOnly)
    setExcludeUntagged(undo.excludeUntagged)
    setPinnedOnly(undo.pinnedOnly)
    setExcludePinned(undo.excludePinned)
    setChainedOnly(undo.chainedOnly)
    setExcludeChained(undo.excludeChained)
    setMediaFilter(undo.mediaFilter)
    setExcludedMediaFilter(undo.excludedMediaFilter)
    setSelectedColors(undo.selectedColors)
    setExcludedColors(undo.excludedColors)
    setSearchQuery(undo.searchQuery)
  }

  const dismissFilterUndo = () => {
    setFilterUndo(null)
  }

  const toggleDeck = (deckId: string) => {
    setExcludedDeckIds((prev) => prev.filter((id) => id !== deckId))
    setIncludedDeckIds((prev) =>
      prev.includes(deckId)
        ? prev.filter((id) => id !== deckId)
        : [...prev, deckId],
    )
  }

  const selectDeck = (deckId: string) => {
    setExcludedDeckIds((prev) => prev.filter((id) => id !== deckId))
    setIncludedDeckIds((prev) =>
      prev.includes(deckId) ? prev : [...prev, deckId],
    )
  }

  const removeDeck = (deckId: string) => {
    setIncludedDeckIds((prev) => prev.filter((id) => id !== deckId))
  }

  const excludeDeck = (deckId: string) => {
    setIncludedDeckIds((prev) => prev.filter((id) => id !== deckId))
    setExcludedDeckIds((prev) =>
      prev.includes(deckId) ? prev : [...prev, deckId],
    )
  }

  const removeExcludedDeck = (deckId: string) => {
    setExcludedDeckIds((prev) => prev.filter((id) => id !== deckId))
  }

  const removeDeletedTagIdsFromSelection = (deletedIds: Set<string>) => {
    if (deletedIds.size === 0) return
    setSelectedTagIds((prev) => prev.filter((id) => !deletedIds.has(id)))
    setExcludedTagIds((prev) => prev.filter((id) => !deletedIds.has(id)))
  }

  const replaceTagIdInSelection = (oldTagId: string, newTagId: string) => {
    if (!oldTagId || !newTagId || oldTagId === newTagId) return
    const nextExcluded = deduplicateIds(
      excludedTagIds().map((id) => (id === oldTagId ? newTagId : id)),
    )
    const excludedSet = new Set(nextExcluded)
    const nextSelected = deduplicateIds(
      selectedTagIds().map((id) => (id === oldTagId ? newTagId : id)),
    ).filter((id) => !excludedSet.has(id))

    setExcludedTagIds(nextExcluded)
    setSelectedTagIds(nextSelected)
  }

  const pruneMissingTagIds = (validTagIds: ReadonlySet<string>) => {
    setSelectedTagIds((prev) => {
      const next = prev.filter((id) => validTagIds.has(id))
      return next.length === prev.length ? prev : next
    })
    setExcludedTagIds((prev) => {
      const next = prev.filter((id) => validTagIds.has(id))
      return next.length === prev.length ? prev : next
    })
  }

  const removeDeckIdFromSelection = (deckId: string) => {
    setIncludedDeckIds((prev) => prev.filter((id) => id !== deckId))
    setExcludedDeckIds((prev) => prev.filter((id) => id !== deckId))
  }

  return {
    sortedDecks,
    filteredNotes,
    isFilteredSubset,
    hasActiveFilters,
    matchingDeckIds,
    chains,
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
    pinnedOnly,
    excludePinned,
    pinnedCount,
    chainedOnly,
    excludeChained,
    imageCount,
    chainedCount,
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
    selectPinned,
    clearPinned,
    selectExcludePinned,
    clearExcludePinned,
    selectImage,
    excludeImage,
    selectChained,
    clearChained,
    selectExcludeChained,
    clearExcludeChained,
    clearMediaFilter,
    clearExcludedMediaFilter,
    toggleColorFilter,
    excludeColorFilter,
    removeColorFilter,
    removeExcludedColorFilter,
    clearFilters,
    filterUndo,
    undoClearFilters,
    dismissFilterUndo,
    toggleDeck,
    selectDeck,
    removeDeck,
    excludeDeck,
    removeExcludedDeck,
    removeDeletedTagIdsFromSelection,
    replaceTagIdInSelection,
    pruneMissingTagIds,
    removeDeckIdFromSelection,
  }
}

export type FiltersStore = ReturnType<typeof createFiltersStore>
