import { useCallback, useEffect, useMemo, useState } from 'react'
import { buildNoteChains, extractTagFacets, filterNotes } from '../domain'
import type { NoteRepository } from '../repositories'
import type { CreateNoteInput, Note, Tag, UpdateNoteInput } from '../types'

/**
 * 付箋・タグのメモリ内キャッシュ、動的タグドリルダウン、CRUD操作を提供するカスタムフック。
 */
export function useNotes(repository: NoteRepository) {
  const [notes, setNotes] = useState<Note[]>([])
  const [tags, setTags] = useState<Tag[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([])
  const [untaggedOnly, setUntaggedOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const reload = useCallback(async () => {
    try {
      const [loadedNotes, loadedTags] = await Promise.all([
        repository.getAllNotes(),
        repository.getAllTags(),
      ])
      setNotes(loadedNotes)
      setTags(loadedTags)
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'データの読み込みに失敗しました')
    } finally {
      setIsLoading(false)
    }
  }, [repository])

  useEffect(() => {
    void reload()
  }, [reload])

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
    () => (untaggedOnly ? [] : extractTagFacets(filteredNotes, selectedTagIds)),
    [filteredNotes, selectedTagIds, untaggedOnly],
  )

  const chains = useMemo(() => buildNoteChains(filteredNotes), [filteredNotes])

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

  const createNote = useCallback(
    async (input: CreateNoteInput) => {
      const created = await repository.createNote(input)
      await reload()
      return created
    },
    [repository, reload],
  )

  const updateNote = useCallback(
    async (id: string, input: UpdateNoteInput) => {
      const updated = await repository.updateNote(id, input)
      await reload()
      return updated
    },
    [repository, reload],
  )

  const deleteNote = useCallback(
    async (id: string) => {
      await repository.deleteNote(id)
      await reload()
    },
    [repository, reload],
  )

  return {
    notes,
    tags,
    filteredNotes,
    chains,
    tagFacets,
    selectedTags,
    selectedTagIds,
    untaggedOnly,
    untaggedCount,
    searchQuery,
    isLoading,
    error,
    setSearchQuery,
    selectTag,
    removeTag,
    navigateBreadcrumb,
    selectUntagged,
    clearFilters,
    createNote,
    updateNote,
    deleteNote,
  }
}
