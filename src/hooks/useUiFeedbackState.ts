import type { Accessor } from 'solid-js'
import { isS3AutoSyncEligible, type ByosConfig } from '../byos'
import type { TagFacet } from '../types'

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
  isAuthenticated: Accessor<boolean>
  hasPendingChanges: Accessor<boolean>
  selectedNoteIds: Accessor<string[]>
  isManagingTags: Accessor<boolean>
  tagFacets: Accessor<TagFacet[]>
}

export interface ActiveUndoInfo {
  label: string
  onUndo: () => void
  onDismiss: () => void
}

/**
 * Undo トースト・未同期トースト・モバイル FAB 位置などの UI フィードバック派生状態を管理するフック。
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

  const showPendingSyncToast = () =>
    options.isAuthenticated() &&
    options.hasPendingChanges() &&
    !isS3AutoSyncActive() &&
    !(!options.isReadOnly() && options.selectedNoteIds().length > 0) &&
    !(
      !options.isReadOnly() &&
      options.isManagingTags() &&
      options.tagFacets().length > 0
    )

  const mobileFabPositionClass = () =>
    showUndoToast()
      ? 'hidden md:flex bottom-6'
      : showPendingSyncToast()
        ? 'flex bottom-20 md:bottom-6'
        : 'flex bottom-6'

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
    showPendingSyncToast,
    mobileFabPositionClass,
    currentUndoLabel,
  }
}
