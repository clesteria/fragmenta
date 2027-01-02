import type { Accessor } from 'solid-js'
import { isS3AutoSyncEligible, type ByosConfig } from '../byos'

export interface UseUiFeedbackStateOptions {
  isReadOnly: Accessor<boolean>
  deleteUndo: Accessor<{ label: string } | null>
  undoDelete: () => Promise<void>
  dismissDeleteUndo: () => void
  filterUndo: Accessor<unknown>
  undoClearFilters: () => void
  dismissFilterUndo: () => void
  byosConfig: Accessor<ByosConfig>
  autoSync: Accessor<boolean>
  isAutoSyncPausedByAuthError: Accessor<boolean>
}

export interface ActiveUndoInfo {
  label: string
  onUndo: () => void
  onDismiss: () => void
}

/**
 * Undo トースト・モバイル FAB 位置などの UI フィードバック派生状態を管理するフック。
 */
export function useUiFeedbackState(options: UseUiFeedbackStateOptions) {
  const activeUndo = (): ActiveUndoInfo | null => {
    const del = !options.isReadOnly() ? options.deleteUndo() : null
    if (del) {
      return {
        label: del.label,
        onUndo: () => void options.undoDelete(),
        onDismiss: options.dismissDeleteUndo,
      }
    }
    const flt = options.filterUndo()
    if (flt) {
      return {
        label: 'Cleared filters',
        onUndo: options.undoClearFilters,
        onDismiss: options.dismissFilterUndo,
      }
    }
    return null
  }

  const showUndoToast = () => Boolean(activeUndo())

  const isS3AutoSyncActive = () =>
    isS3AutoSyncEligible(options.byosConfig()) &&
    options.autoSync() &&
    !options.isAutoSyncPausedByAuthError()

  const mobileFabPositionClass = () =>
    showUndoToast() ? 'hidden md:flex bottom-6' : 'flex bottom-6'

  let lastUndoLabel = ''
  const currentUndoLabel = () => {
    const undo = activeUndo()
    if (undo) {
      lastUndoLabel = undo.label
    }
    return undo?.label ?? lastUndoLabel
  }

  return {
    activeUndo,
    showUndoToast,
    isS3AutoSyncActive,
    mobileFabPositionClass,
    currentUndoLabel,
  }
}
