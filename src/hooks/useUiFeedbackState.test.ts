import { createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import type { ByosConfig } from '../byos'
import type { TagFacet } from '../types'
import { useUiFeedbackState } from './useUiFeedbackState'

describe('useUiFeedbackState', () => {
  it('computes activeUndo, pending sync toast, and mobile FAB position class', () => {
    let dispose!: () => void
    const ctx = createRoot((d) => {
      dispose = d
      const [isReadOnly, setIsReadOnly] = createSignal(false)
      const [deleteUndo, setDeleteUndo] = createSignal<{
        label: string
      } | null>({ label: 'Deleted 1 card' })
      const [filterUndo, setFilterUndo] = createSignal<unknown>(null)
      const [byosConfig] = createSignal<ByosConfig>({
        mode: 'local',
      } as ByosConfig)
      const [autoSync] = createSignal(false)
      const [isAutoSyncPausedByAuthError] = createSignal(false)
      const [isAuthenticated, setIsAuthenticated] = createSignal(true)
      const [hasPendingChanges, setHasPendingChanges] = createSignal(true)
      const [selectedNoteIds, setSelectedNoteIds] = createSignal<string[]>([])
      const [isManagingTags] = createSignal(false)
      const [tagFacets] = createSignal<TagFacet[]>([])

      const undoDelete = vi.fn(async () => {})
      const dismissDeleteUndo = vi.fn()
      const undoClearFilters = vi.fn()
      const dismissFilterUndo = vi.fn()

      const hook = useUiFeedbackState({
        isReadOnly,
        deleteUndo,
        undoDelete,
        dismissDeleteUndo,
        filterUndo,
        undoClearFilters,
        dismissFilterUndo,
        byosConfig,
        autoSync,
        isAutoSyncPausedByAuthError,
        isAuthenticated,
        hasPendingChanges,
        selectedNoteIds,
        isManagingTags,
        tagFacets,
      })

      return {
        hook,
        setIsReadOnly,
        setDeleteUndo,
        setFilterUndo,
        setIsAuthenticated,
        setHasPendingChanges,
        setSelectedNoteIds,
        undoDelete,
        undoClearFilters,
      }
    })
    try {
      const {
        hook,
        setIsReadOnly,
        setDeleteUndo,
        setFilterUndo,
        setIsAuthenticated,
        setHasPendingChanges,
        setSelectedNoteIds,
        undoDelete,
        undoClearFilters,
      } = ctx

      expect(hook.showUndoToast()).toBe(true)
      expect(hook.activeUndo()?.label).toBe('Deleted 1 card')
      expect(hook.currentUndoLabel()).toBe('Deleted 1 card')
      expect(hook.mobileFabPositionClass()).toBe('hidden md:flex bottom-6')

      hook.activeUndo()?.onUndo()
      expect(undoDelete).toHaveBeenCalledTimes(1)

      // ReadOnly 時は deleteUndo が無効化され、filterUndo が有効になる
      setIsReadOnly(true)
      setFilterUndo({ restored: true })
      flush()
      expect(hook.activeUndo()?.label).toBe('Cleared filters')
      expect(hook.currentUndoLabel()).toBe('Cleared filters')
      hook.activeUndo()?.onUndo()
      expect(undoClearFilters).toHaveBeenCalledTimes(1)

      // Undo が消えても直前のラベルが維持される
      setDeleteUndo(null)
      setFilterUndo(null)
      flush()
      expect(hook.showUndoToast()).toBe(false)
      expect(hook.currentUndoLabel()).toBe('Cleared filters')

      // 未同期トースト表示中は FAB が上にずれる
      setIsReadOnly(false)
      flush()
      expect(hook.showPendingSyncToast()).toBe(true)
      expect(hook.mobileFabPositionClass()).toBe('flex bottom-20 md:bottom-6')

      // 選択中は未同期トーストが非表示になる
      setSelectedNoteIds(['n1'])
      flush()
      expect(hook.showPendingSyncToast()).toBe(false)
      expect(hook.mobileFabPositionClass()).toBe('flex bottom-6')

      setSelectedNoteIds([])
      setHasPendingChanges(false)
      setIsAuthenticated(false)
      flush()
      expect(hook.showPendingSyncToast()).toBe(false)
    } finally {
      dispose?.()
    }
  })
})
