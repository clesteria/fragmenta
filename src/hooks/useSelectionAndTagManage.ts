import {
  createEffect,
  createMemo,
  createSignal,
  on,
  type Accessor,
} from 'solid-js'
import type { Note, NoteChain, NoteColor, Tag, TagFacet } from '../types'

export interface UseSelectionAndTagManageOptions {
  notes: Accessor<Note[]>
  chains: Accessor<NoteChain[]>
  tagFacets: Accessor<TagFacet[]>
  isReadOnly: Accessor<boolean>
  activeWorkspaceId: Accessor<string>
  bulkDeleteNotes: (ids: string[]) => Promise<void>
  pinTags: (tagNames: string[], pinned: boolean) => Promise<void>
  deleteTags: (tagNames: string[]) => Promise<void>
  renameTag: (oldName: string, newName: string) => Promise<void>
  showToast: (
    message: string,
    variant?: 'success' | 'error' | 'warning',
  ) => void
  onClearSelectionFocus?: () => void
}

export interface BulkSelectionSnapshot {
  selectedCount: number
  singleSelectedNote: Note | null
  allSelectedPinned: boolean
  selectedNotesTags: Tag[]
}

/**
 * カード選択・タグ管理選択状態および関連する一括操作ハンドラを管理するフック。
 */
export function useSelectionAndTagManage(
  options: UseSelectionAndTagManageOptions,
) {
  const [selectedNoteIds, setSelectedNoteIds] = createSignal<string[]>([])
  const [isManagingTags, setIsManagingTags] = createSignal(false)
  const [selectedManageTagNames, setSelectedManageTagNames] = createSignal<
    string[]
  >([])

  const visibleNoteIds = createMemo(() => options.chains().map((c) => c[0].id))

  createEffect(
    on(
      options.activeWorkspaceId,
      () => {
        setSelectedNoteIds([])
      },
      { defer: true },
    ),
  )

  createEffect(() => {
    if (options.isReadOnly()) {
      setSelectedNoteIds([])
    }
  })

  // 削除や絞り込み・編集により一覧から非表示になった付箋 ID を選択状態から除外する
  createEffect(() => {
    const currentSelected = selectedNoteIds()
    if (currentSelected.length === 0) return
    const visibleIdSet = new Set(visibleNoteIds())
    const next = currentSelected.filter((id) => visibleIdSet.has(id))
    if (next.length !== currentSelected.length) {
      setSelectedNoteIds(next)
    }
  })

  const clearSelectedNoteIds = () => {
    setSelectedNoteIds([])
  }

  const handleToggleNoteSelection = (noteId: string) => {
    setSelectedNoteIds((prev) =>
      prev.includes(noteId)
        ? prev.filter((id) => id !== noteId)
        : [...prev, noteId],
    )
  }

  const handleClearSelection = () => {
    setSelectedNoteIds([])
    options.onClearSelectionFocus?.()
  }

  const handleSelectAllNotes = () => {
    setSelectedNoteIds(visibleNoteIds())
  }

  const handleExitTagManage = () => {
    setIsManagingTags(false)
    setSelectedManageTagNames([])
  }

  const handleToggleManageTags = () => {
    setIsManagingTags((prev) => {
      const next = !prev
      if (next) {
        setSelectedNoteIds([])
      } else {
        setSelectedManageTagNames([])
      }
      return next
    })
  }

  const handleToggleManageTagName = (tagName: string) => {
    setSelectedManageTagNames((prev) =>
      prev.includes(tagName)
        ? prev.filter((name) => name !== tagName)
        : [...prev, tagName],
    )
  }

  const handleToggleSelectAllManageTags = () => {
    const facets = options.tagFacets()
    if (selectedManageTagNames().length === facets.length) {
      setSelectedManageTagNames([])
    } else {
      setSelectedManageTagNames(facets.map((f) => f.tag.name))
    }
  }

  const selectedNoteIdSet = createMemo(() => new Set(selectedNoteIds()))

  const singleSelectedNote = createMemo(() => {
    const ids = selectedNoteIds()
    if (ids.length !== 1) return null
    return options.notes().find((n) => n.id === ids[0]) ?? null
  })

  const areAllSelectedPinned = createMemo(() => {
    const idSet = selectedNoteIdSet()
    const selectedNotes = options.notes().filter((note) => idSet.has(note.id))
    return (
      selectedNotes.length > 0 && selectedNotes.every((note) => note.is_pinned)
    )
  })

  const areAllSelectedTagsPinned = createMemo(() => {
    const selectedNames = selectedManageTagNames()
    if (selectedNames.length === 0) return false
    const selectedSet = new Set(selectedNames)
    const selectedFacets = options
      .tagFacets()
      .filter((f) => selectedSet.has(f.tag.name))
    return selectedFacets.length > 0 && selectedFacets.every((f) => f.isPinned)
  })

  const selectedNotesTags = createMemo(() => {
    const idSet = selectedNoteIdSet()
    const tagMap = new Map<string, Tag>()
    for (const note of options.notes()) {
      if (!idSet.has(note.id)) continue
      for (const tag of note.tags) {
        if (!tagMap.has(tag.id)) {
          tagMap.set(tag.id, tag)
        }
      }
    }
    return Array.from(tagMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'ja'),
    )
  })

  let lastBulkSnapshot: BulkSelectionSnapshot = {
    selectedCount: 0,
    singleSelectedNote: null,
    allSelectedPinned: false,
    selectedNotesTags: [],
  }

  const bulkSnapshot = (): BulkSelectionSnapshot => {
    const ids = selectedNoteIds()
    if (ids.length > 0) {
      lastBulkSnapshot = {
        selectedCount: ids.length,
        singleSelectedNote: singleSelectedNote(),
        allSelectedPinned: areAllSelectedPinned(),
        selectedNotesTags: selectedNotesTags(),
      }
    }
    return lastBulkSnapshot
  }

  const handleCopyNoteContent = async (target: Note) => {
    if (!target.content) return
    try {
      await navigator.clipboard.writeText(target.content)
      options.showToast('Copied body', 'success')
    } catch {
      options.showToast('Failed to copy', 'error')
    }
  }

  const handleBulkDeleteSelected = async () => {
    await options.bulkDeleteNotes(selectedNoteIds())
    setSelectedNoteIds([])
  }

  const handleBulkPinTags = async (pinned: boolean) => {
    await options.pinTags(selectedManageTagNames(), pinned)
    setSelectedManageTagNames([])
  }

  const handleBulkDeleteTags = async (tagNames: string[]) => {
    await options.deleteTags(tagNames)
    setSelectedManageTagNames((prev) =>
      prev.filter((name) => !tagNames.includes(name)),
    )
  }

  const handleRenameTag = async (oldName: string, newName: string) => {
    await options.renameTag(oldName, newName)
    const resolved = newName.trim()
    setSelectedManageTagNames((prev) =>
      prev.includes(oldName)
        ? Array.from(new Set(prev.map((n) => (n === oldName ? resolved : n))))
        : prev,
    )
  }

  return {
    selectedNoteIds,
    clearSelectedNoteIds,
    isManagingTags,
    selectedManageTagNames,
    visibleNoteIds,
    selectedNoteIdSet,
    singleSelectedNote,
    areAllSelectedPinned,
    areAllSelectedTagsPinned,
    selectedNotesTags,
    bulkSnapshot,
    handleToggleNoteSelection,
    handleClearSelection,
    handleSelectAllNotes,
    handleExitTagManage,
    handleToggleManageTags,
    handleToggleManageTagName,
    handleToggleSelectAllManageTags,
    handleCopyNoteContent,
    handleBulkDeleteSelected,
    handleBulkPinTags,
    handleBulkDeleteTags,
    handleRenameTag,
  }
}

export type { NoteColor }
