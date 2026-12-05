import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  extractTagFacets,
  filterNotes,
  splitAndSortNoteChains,
  type MediaFilter,
} from '../domain'
import type {
  Deck,
  Note,
  NoteColor,
  NoteSortBy,
  Tag,
  TagConfig,
} from '../types'
import { sortDecksByOrder } from './noteStateUtils'

interface UseNoteFiltersParams {
  notes: Note[]
  tags: Tag[]
  tagConfigs: TagConfig[]
  decks: Deck[]
  resetKey: unknown
  sortOptions?: {
    pinnedSortBy?: NoteSortBy
    normalSortBy?: NoteSortBy
    bundleChains?: boolean
  }
}

/**
 * 付箋一覧のフィルタリング・ファセット集計・連鎖グループソート状態を管理するカスタムフック。
 */
export function useNoteFilters({
  notes,
  tags,
  tagConfigs,
  decks,
  resetKey,
  sortOptions,
}: UseNoteFiltersParams) {
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [excludedTagIds, setExcludedTagIds] = useState<string[]>([])
  const [includedDeckIds, setIncludedDeckIds] = useState<string[]>([])
  const [excludedDeckIds, setExcludedDeckIds] = useState<string[]>([])
  const [untaggedOnly, setUntaggedOnly] = useState(false)
  const [excludeUntagged, setExcludeUntagged] = useState(false)
  const [mediaFilter, setMediaFilter] = useState<MediaFilter | null>(null)
  const [excludedMediaFilter, setExcludedMediaFilter] =
    useState<MediaFilter | null>(null)
  const [selectedColors, setSelectedColors] = useState<NoteColor[]>([])
  const [excludedColors, setExcludedColors] = useState<NoteColor[]>([])
  const [searchQuery, setSearchQuery] = useState('')

  useEffect(() => {
    setExcludedTagIds([])
    setIncludedDeckIds([])
    setExcludedDeckIds([])
    setExcludeUntagged(false)
    setMediaFilter(null)
    setExcludedMediaFilter(null)
    setSelectedColors([])
    setExcludedColors([])
  }, [resetKey])

  const sortedDecks = useMemo(() => sortDecksByOrder(decks), [decks])

  const filteredNotes = useMemo(
    () =>
      filterNotes(notes, {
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
        decks,
      }),
    [
      notes,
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
      decks,
    ],
  )

  const tagFacets = useMemo(
    () =>
      untaggedOnly
        ? []
        : extractTagFacets(
            filteredNotes,
            selectedTagIds,
            tagConfigs,
            excludedTagIds,
          ),
    [filteredNotes, selectedTagIds, excludedTagIds, untaggedOnly, tagConfigs],
  )

  const { pinnedChains, normalChains } = useMemo(
    () =>
      splitAndSortNoteChains(filteredNotes, {
        pinnedSortBy: sortOptions?.pinnedSortBy,
        normalSortBy: sortOptions?.normalSortBy,
        bundleChains: sortOptions?.bundleChains,
      }),
    [
      filteredNotes,
      sortOptions?.pinnedSortBy,
      sortOptions?.normalSortBy,
      sortOptions?.bundleChains,
    ],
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

  const excludedTags = useMemo(() => {
    const tagMap = new Map(tags.map((t) => [t.id, t]))
    return excludedTagIds
      .map((id) => tagMap.get(id))
      .filter((t): t is Tag => t !== undefined)
  }, [tags, excludedTagIds])

  const selectedDecks = useMemo(() => {
    const deckMap = new Map(decks.map((d) => [d.id, d]))
    return includedDeckIds
      .map((id) => deckMap.get(id))
      .filter((d): d is Deck => d !== undefined)
  }, [decks, includedDeckIds])

  const excludedDecks = useMemo(() => {
    const deckMap = new Map(decks.map((d) => [d.id, d]))
    return excludedDeckIds
      .map((id) => deckMap.get(id))
      .filter((d): d is Deck => d !== undefined)
  }, [decks, excludedDeckIds])

  const untaggedCount = useMemo(
    () => notes.filter((n) => n.tags.length === 0).length,
    [notes],
  )

  const selectTag = useCallback((tagId: string) => {
    setUntaggedOnly(false)
    setExcludedTagIds((prev) => prev.filter((id) => id !== tagId))
    setSelectedTagIds((prev) =>
      prev.includes(tagId) ? prev : [...prev, tagId],
    )
  }, [])

  const removeTag = useCallback((tagId: string) => {
    setSelectedTagIds((prev) => prev.filter((id) => id !== tagId))
  }, [])

  const excludeTag = useCallback((tagId: string) => {
    setSelectedTagIds((prev) => prev.filter((id) => id !== tagId))
    setExcludedTagIds((prev) =>
      prev.includes(tagId) ? prev : [...prev, tagId],
    )
  }, [])

  const removeExcludedTag = useCallback((tagId: string) => {
    setExcludedTagIds((prev) => prev.filter((id) => id !== tagId))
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
    setExcludeUntagged(false)
    setUntaggedOnly(true)
  }, [])

  const clearUntagged = useCallback(() => {
    setUntaggedOnly(false)
  }, [])

  const selectExcludeUntagged = useCallback(() => {
    setUntaggedOnly(false)
    setExcludeUntagged(true)
  }, [])

  const clearExcludeUntagged = useCallback(() => {
    setExcludeUntagged(false)
  }, [])

  const toggleMediaFilter = useCallback(
    (mode: MediaFilter) => {
      if (mediaFilter === mode || excludedMediaFilter === mode) return
      setMediaFilter(mode)
    },
    [mediaFilter, excludedMediaFilter],
  )

  const excludeMediaFilter = useCallback(
    (mode: MediaFilter) => {
      if (mediaFilter === mode || excludedMediaFilter === mode) return
      setExcludedMediaFilter(mode)
    },
    [mediaFilter, excludedMediaFilter],
  )

  const clearMediaFilter = useCallback(() => {
    setMediaFilter(null)
  }, [])

  const clearExcludedMediaFilter = useCallback(() => {
    setExcludedMediaFilter(null)
  }, [])

  const toggleColorFilter = useCallback(
    (color: NoteColor) => {
      if (selectedColors.includes(color) || excludedColors.includes(color)) {
        return
      }
      setSelectedColors((prev) => [...prev, color])
    },
    [selectedColors, excludedColors],
  )

  const excludeColorFilter = useCallback(
    (color: NoteColor) => {
      if (selectedColors.includes(color) || excludedColors.includes(color)) {
        return
      }
      setExcludedColors((prev) => [...prev, color])
    },
    [selectedColors, excludedColors],
  )

  const removeColorFilter = useCallback((color: NoteColor) => {
    setSelectedColors((prev) => prev.filter((c) => c !== color))
  }, [])

  const removeExcludedColorFilter = useCallback((color: NoteColor) => {
    setExcludedColors((prev) => prev.filter((c) => c !== color))
  }, [])

  const clearFilters = useCallback(() => {
    setSelectedTagIds([])
    setExcludedTagIds([])
    setIncludedDeckIds([])
    setExcludedDeckIds([])
    setUntaggedOnly(false)
    setExcludeUntagged(false)
    setMediaFilter(null)
    setExcludedMediaFilter(null)
    setSelectedColors([])
    setExcludedColors([])
  }, [])

  const toggleDeck = useCallback((deckId: string) => {
    setExcludedDeckIds((prev) => prev.filter((id) => id !== deckId))
    setIncludedDeckIds((prev) =>
      prev.includes(deckId)
        ? prev.filter((id) => id !== deckId)
        : [...prev, deckId],
    )
  }, [])

  const selectDeck = useCallback((deckId: string) => {
    setExcludedDeckIds((prev) => prev.filter((id) => id !== deckId))
    setIncludedDeckIds((prev) =>
      prev.includes(deckId) ? prev : [...prev, deckId],
    )
  }, [])

  const removeDeck = useCallback((deckId: string) => {
    setIncludedDeckIds((prev) => prev.filter((id) => id !== deckId))
  }, [])

  const excludeDeck = useCallback((deckId: string) => {
    setIncludedDeckIds((prev) => prev.filter((id) => id !== deckId))
    setExcludedDeckIds((prev) =>
      prev.includes(deckId) ? prev : [...prev, deckId],
    )
  }, [])

  const removeExcludedDeck = useCallback((deckId: string) => {
    setExcludedDeckIds((prev) => prev.filter((id) => id !== deckId))
  }, [])

  const removeDeletedTagIdsFromSelection = useCallback(
    (deletedIds: Set<string>) => {
      if (deletedIds.size === 0) return
      setSelectedTagIds((prev) => prev.filter((id) => !deletedIds.has(id)))
    },
    [],
  )

  const removeDeckIdFromSelection = useCallback((deckId: string) => {
    setIncludedDeckIds((prev) => prev.filter((id) => id !== deckId))
    setExcludedDeckIds((prev) => prev.filter((id) => id !== deckId))
  }, [])

  return {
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
  }
}
