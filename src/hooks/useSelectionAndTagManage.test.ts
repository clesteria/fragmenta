import { createRoot, createSignal } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Note, NoteChain, Tag, TagFacet } from '../types'
import { useSelectionAndTagManage } from './useSelectionAndTagManage'

function makeTag(id: string, name: string): Tag {
  return {
    id,
    user_id: 'u1',
    name,
  }
}

function makeNote(id: string, overrides: Partial<Note> = {}): Note {
  return {
    id,
    user_id: 'u1',
    content: `content-${id}`,
    tags: [],
    next_note_ids: [],
    color: 'default',
    is_pinned: false,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

describe('useSelectionAndTagManage', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('manages note selection, derived states, and workspace/readonly/visibility clearing', () => {
    const tAlpha = makeTag('t1', 'alpha')
    const tBeta = makeTag('t2', 'beta')
    const n1 = makeNote('n1', { is_pinned: true, tags: [tBeta] })
    const n2 = makeNote('n2', { is_pinned: false, tags: [tAlpha, tBeta] })

    let dispose!: () => void
    try {
      let hook!: ReturnType<typeof useSelectionAndTagManage>
      let setChains!: (v: NoteChain[]) => void
      let setIsReadOnly!: (v: boolean) => void
      let setActiveWorkspaceId!: (v: string) => void
      const onClearSelectionFocus = vi.fn()

      createRoot((d) => {
        dispose = d
        const [notes] = createSignal<Note[]>([n1, n2])
        const [chains, _setChains] = createSignal<NoteChain[]>([[n1], [n2]])
        setChains = _setChains
        const [tagFacets] = createSignal<TagFacet[]>([])
        const [isReadOnly, _setIsReadOnly] = createSignal(false)
        setIsReadOnly = _setIsReadOnly
        const [activeWorkspaceId, _setActiveWorkspaceId] = createSignal('ws-1')
        setActiveWorkspaceId = _setActiveWorkspaceId

        hook = useSelectionAndTagManage({
          notes,
          chains,
          tagFacets,
          isReadOnly,
          activeWorkspaceId,
          bulkDeleteNotes: vi.fn(async () => {}),
          pinTags: vi.fn(async () => {}),
          deleteTags: vi.fn(async () => {}),
          renameTag: vi.fn(async () => {}),
          showToast: vi.fn(),
          onClearSelectionFocus,
        })
      })

      expect(hook.visibleNoteIds()).toEqual(['n1', 'n2'])

      hook.handleToggleNoteSelection('n1')
      expect(hook.selectedNoteIds()).toEqual(['n1'])
      expect(hook.singleSelectedNote()?.id).toBe('n1')
      expect(hook.areAllSelectedPinned()).toBe(true)
      expect(hook.bulkSnapshot()).toMatchObject({
        selectedCount: 1,
        allSelectedPinned: true,
      })

      hook.handleToggleNoteSelection('n2')
      expect(hook.selectedNoteIds()).toEqual(['n1', 'n2'])
      expect(hook.singleSelectedNote()).toBeNull()
      expect(hook.areAllSelectedPinned()).toBe(false)
      expect(hook.selectedNotesTags().map((t) => t.name)).toEqual([
        'alpha',
        'beta',
      ])

      // 非表示になったカード ID は自動で除外される
      setChains([[n1]])
      expect(hook.selectedNoteIds()).toEqual(['n1'])

      // Clear selection calls focus clear callback and preserves last snapshot
      hook.handleClearSelection()
      expect(hook.selectedNoteIds()).toEqual([])
      expect(onClearSelectionFocus).toHaveBeenCalledTimes(1)
      expect(hook.bulkSnapshot().selectedCount).toBe(1)

      // ReadOnly 化で選択解除
      hook.handleSelectAllNotes()
      expect(hook.selectedNoteIds()).toEqual(['n1'])
      setIsReadOnly(true)
      expect(hook.selectedNoteIds()).toEqual([])

      // ワークスペース切替で選択解除
      setIsReadOnly(false)
      hook.handleToggleNoteSelection('n1')
      expect(hook.selectedNoteIds()).toEqual(['n1'])
      setActiveWorkspaceId('ws-2')
      expect(hook.selectedNoteIds()).toEqual([])
    } finally {
      dispose?.()
    }
  })

  it('manages tag selection mode and bulk tag/note actions', async () => {
    const t1 = makeTag('t1', 'one')
    const t2 = makeTag('t2', 'two')
    const n1 = makeNote('n1')

    let dispose!: () => void
    try {
      let hook!: ReturnType<typeof useSelectionAndTagManage>
      const bulkDeleteNotes = vi.fn(async () => {})
      const pinTags = vi.fn(async () => {})
      const deleteTags = vi.fn(async () => {})
      const renameTag = vi.fn(async () => {})
      const showToast = vi.fn()

      createRoot((d) => {
        dispose = d
        const [notes] = createSignal<Note[]>([n1])
        const [chains] = createSignal<NoteChain[]>([[n1]])
        const [tagFacets] = createSignal<TagFacet[]>([
          { tag: t1, count: 1, isPinned: true },
          { tag: t2, count: 2, isPinned: false },
        ])
        const [isReadOnly] = createSignal(false)
        const [activeWorkspaceId] = createSignal('ws-1')

        hook = useSelectionAndTagManage({
          notes,
          chains,
          tagFacets,
          isReadOnly,
          activeWorkspaceId,
          bulkDeleteNotes,
          pinTags,
          deleteTags,
          renameTag,
          showToast,
        })

        hook.handleToggleNoteSelection('n1')
        expect(hook.selectedNoteIds()).toEqual(['n1'])

        // タグ管理モード ON でカード選択がクリアされる
        hook.handleToggleManageTags()
        expect(hook.isManagingTags()).toBe(true)
        expect(hook.selectedNoteIds()).toEqual([])

        hook.handleToggleManageTagName('one')
        expect(hook.selectedManageTagNames()).toEqual(['one'])
        expect(hook.areAllSelectedTagsPinned()).toBe(true)

        hook.handleToggleSelectAllManageTags()
        expect(hook.selectedManageTagNames()).toEqual(['one', 'two'])
        expect(hook.areAllSelectedTagsPinned()).toBe(false)

        hook.handleToggleSelectAllManageTags()
        expect(hook.selectedManageTagNames()).toEqual([])

        hook.handleToggleManageTagName('one')
        hook.handleToggleManageTags()
        expect(hook.isManagingTags()).toBe(false)
        expect(hook.selectedManageTagNames()).toEqual([])
      })

      hook.handleToggleManageTagName('one')
      hook.handleToggleManageTagName('two')
      await hook.handleRenameTag('one', ' one-renamed ')
      expect(renameTag).toHaveBeenCalledWith('one', ' one-renamed ')
      expect(hook.selectedManageTagNames()).toEqual(['one-renamed', 'two'])

      await hook.handleBulkDeleteTags(['two'])
      expect(deleteTags).toHaveBeenCalledWith(['two'])
      expect(hook.selectedManageTagNames()).toEqual(['one-renamed'])

      await hook.handleBulkPinTags(true)
      expect(pinTags).toHaveBeenCalledWith(['one-renamed'], true)
      expect(hook.selectedManageTagNames()).toEqual([])

      hook.handleToggleNoteSelection('n1')
      await hook.handleBulkDeleteSelected()
      expect(bulkDeleteNotes).toHaveBeenCalledWith(['n1'])
      expect(hook.selectedNoteIds()).toEqual([])

      vi.stubGlobal('navigator', {
        clipboard: { writeText: vi.fn(async () => {}) },
      })
      await hook.handleCopyNoteContent(n1)
      expect(showToast).toHaveBeenCalledWith('Copied body', 'success')
    } finally {
      dispose?.()
    }
  })
})
