import {
  createEffect,
  createMemo,
  untrack,
  type Accessor,
  type Setter,
} from 'solid-js'
import type { DeckModalState, ModalState } from '../components/modal/AppModals'
import { sortChainsBy } from '../domain'
import type { SortPrefs } from './useViewPreferences'
import type { Note } from '../types'

const EMPTY_NOTES: Note[] = []

export interface UseWorkspaceOverlayFlowsOptions {
  modalState: Accessor<ModalState>
  isPublicAuthOpen: Accessor<boolean>
  setIsPublicAuthOpen: Setter<boolean>
  isAboutModalOpen: Accessor<boolean>
  isDisclaimerModalOpen: Accessor<boolean>
  deckModalState: Accessor<DeckModalState>
  sortModalGroup: Accessor<'pinned' | 'normal' | null>
  lightboxImageId: Accessor<string | null>
  isWorkspaceModalOpen: Accessor<boolean>
  setIsWorkspaceModalOpen: Setter<boolean>
  setWorkspaceModalInitialEditId: Setter<string | null>
  pendingWorkspaceMenuAction: Accessor<(() => void) | null>
  setPendingWorkspaceMenuAction: Setter<(() => void) | null>
  setIsConfirmingDiscard: Setter<boolean>
  isMobileSidebarOpen: Accessor<boolean>
  isShortcutHelpOpen: Accessor<boolean>
  notes: Accessor<Note[]>
  pinnedChains: Accessor<Note[][]>
  normalChains: Accessor<Note[][]>
  isReadOnly: Accessor<boolean>
  canManageWorkspaces: Accessor<boolean>
  activeWorkspaceId: Accessor<string>
  pendingImport: Accessor<unknown | null>
  importError: Accessor<unknown | null>
  pendingRemoteMigration: Accessor<unknown | null>
  pendingRemoteConnectMissing: Accessor<unknown | null>
  executeMigrationUploadLocal: (
    onCompleted: (nextActiveId: string) => Promise<void>,
  ) => Promise<void>
  executeMigrationUseRemote: (onCompleted: () => Promise<void>) => Promise<void>
  selectWorkspace: (workspaceId: string) => void
  reloadWorkspaces: () => Promise<void>
  reload: () => Promise<void>
  updateNoteOrders: (
    group: 'pinned' | 'normal',
    orderedIds: string[],
  ) => Promise<void>
  updateSortPrefs: (patch: Partial<SortPrefs>) => void
  discardPendingChanges: () => Promise<void>
  pushPendingChanges: () => Promise<{ status: string }>
  getMainScrollContainerEl: () => HTMLDivElement | undefined
}

/**
 * モーダル・オーバーレイの統合判定、終了後のメイン領域フォーカス復帰、
 * およびワークスペース確認・マイグレーション・ソート保存フローを管理するフック。
 */
export function useWorkspaceOverlayFlows(
  options: UseWorkspaceOverlayFlowsOptions,
) {
  const isAnyModalOpen = () =>
    options.modalState() !== null ||
    options.isPublicAuthOpen() ||
    options.isAboutModalOpen() ||
    options.isDisclaimerModalOpen() ||
    options.pendingImport() !== null ||
    options.importError() !== null ||
    options.isWorkspaceModalOpen() ||
    options.pendingWorkspaceMenuAction() !== null ||
    options.sortModalGroup() !== null ||
    options.lightboxImageId() !== null ||
    options.pendingRemoteMigration() !== null ||
    options.pendingRemoteConnectMissing() !== null

  const activeNote = createMemo(() => {
    const current = options.modalState()
    if (current?.mode !== 'edit') return null
    return options.notes().find((n) => n.id === current.noteId) ?? null
  })

  const activeFocusNote = createMemo(() => {
    const current = options.modalState()
    if (current?.mode !== 'focus') return null
    return options.notes().find((n) => n.id === current.noteId) ?? null
  })

  const isModalOpen = () => {
    const current = options.modalState()
    return (
      !options.isReadOnly() &&
      (current?.mode === 'create' ||
        (current?.mode === 'edit' && activeNote() !== null))
    )
  }

  const isFocusModalOpen = () => {
    const current = options.modalState()
    return current?.mode === 'focus' && activeFocusNote() !== null
  }

  const isOverlayOpen = () =>
    isAnyModalOpen() ||
    options.isShortcutHelpOpen() ||
    options.isMobileSidebarOpen() ||
    options.deckModalState() !== null

  let wasOverlayOpen = untrack(isOverlayOpen)
  let hasInitializedMainFocus = false

  createEffect(() => {
    const open = isOverlayOpen()
    const prevWasOverlayOpen = wasOverlayOpen
    wasOverlayOpen = open

    const isInitialFocusPending = !hasInitializedMainFocus
    if (isInitialFocusPending) {
      hasInitializedMainFocus = true
    }

    if (open) return
    if (!isInitialFocusPending && !prevWasOverlayOpen) return

    const activeEl = document.activeElement
    if (activeEl && activeEl !== document.body) return

    // リロード直後やモーダル終了後に PageUp/PageDown/Home/End がそのまま効くようメイン領域へフォーカスする
    options.getMainScrollContainerEl()?.focus({ preventScroll: true })
  })

  const sortModalNotes = createMemo(() => {
    const group = options.sortModalGroup()
    if (options.isReadOnly() || group === null) return EMPTY_NOTES
    return sortChainsBy(
      group === 'pinned' ? options.pinnedChains() : options.normalChains(),
      'custom',
      group === 'pinned',
    ).map((c) => c[0])
  })

  const handleMigrationUploadLocal = async () => {
    await options.executeMigrationUploadLocal(async (nextActiveId) => {
      options.selectWorkspace(nextActiveId)
      await options.reloadWorkspaces()
      await options.reload()
    })
  }

  const handleMigrationUseRemote = async () => {
    await options.executeMigrationUseRemote(async () => {
      await options.reloadWorkspaces()
      await options.reload()
    })
  }

  const handleSaveSortOrder = async (
    group: 'pinned' | 'normal',
    orderedIds: string[],
    isDirty: boolean,
  ) => {
    if (isDirty) {
      await options.updateNoteOrders(group, orderedIds)
    }
    options.updateSortPrefs(
      group === 'pinned' ? { pinned: 'custom' } : { normal: 'custom' },
    )
  }

  const handleConfirmDiscardPendingChanges = async () => {
    await options.discardPendingChanges()
    options.setIsConfirmingDiscard(false)
  }

  const handleOpenStorageOrAuthSettings = () => {
    if (options.isReadOnly()) {
      options.setIsPublicAuthOpen(true)
      return
    }
    if (!options.canManageWorkspaces()) return
    options.setWorkspaceModalInitialEditId(options.activeWorkspaceId())
    options.setIsWorkspaceModalOpen(true)
  }

  const handleDiscardAndContinueWorkspaceMenu = async () => {
    const action = options.pendingWorkspaceMenuAction()
    await options.discardPendingChanges()
    options.setPendingWorkspaceMenuAction(null)
    action?.()
  }

  const handleSyncAndContinueWorkspaceMenu = async () => {
    const action = options.pendingWorkspaceMenuAction()
    const result = await options.pushPendingChanges()
    options.setPendingWorkspaceMenuAction(null)
    if (result.status === 'committed') {
      action?.()
    }
  }

  return {
    isAnyModalOpen,
    activeNote,
    activeFocusNote,
    isModalOpen,
    isFocusModalOpen,
    isOverlayOpen,
    sortModalNotes,
    handleMigrationUploadLocal,
    handleMigrationUseRemote,
    handleSaveSortOrder,
    handleConfirmDiscardPendingChanges,
    handleOpenStorageOrAuthSettings,
    handleDiscardAndContinueWorkspaceMenu,
    handleSyncAndContinueWorkspaceMenu,
  }
}
