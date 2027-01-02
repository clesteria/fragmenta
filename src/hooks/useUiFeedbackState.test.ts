import { createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it, vi } from 'vitest'
import type { ByosConfig } from '../byos'
import { useUiFeedbackState } from './useUiFeedbackState'

describe('useUiFeedbackState', () => {
  it('computes activeUndo and mobile FAB position class without PendingSyncToast', () => {
    let dispose!: () => void
    const ctx = createRoot((d) => {
      dispose = d
      const [isReadOnly, setIsReadOnly] = createSignal(false)
      const [deleteUndo, setDeleteUndo] = createSignal<{
        label: string
      } | null>({ label: 'Deleted 1 card' })
      const [filterUndo, setFilterUndo] = createSignal<unknown>(null)
      const byosConfig = () =>
        ({
          mode: 'local',
        }) as ByosConfig
      const autoSync = () => false
      const isAutoSyncPausedByAuthError = () => false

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
      })

      return {
        hook,
        setIsReadOnly,
        setDeleteUndo,
        setFilterUndo,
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

      // Undo が消えても直前のラベルが維持され、FAB は通常位置に戻る
      setDeleteUndo(null)
      setFilterUndo(null)
      flush()
      expect(hook.showUndoToast()).toBe(false)
      expect(hook.currentUndoLabel()).toBe('Cleared filters')
      expect(hook.mobileFabPositionClass()).toBe('flex bottom-6')

      setIsReadOnly(false)
      flush()
      expect(hook.mobileFabPositionClass()).toBe('flex bottom-6')
    } finally {
      dispose?.()
    }
  })
})
