import { createSignal } from 'solid-js'
import type { DeckModalState, ModalState } from '../components/modal/AppModals'
import type { Note } from '../types'

/**
 * モーダル・ドロワー・確認ダイアログの開閉状態を管理するフック。
 * BYOS 認証ストア等のコールバックから参照されるため、他のストアより先に初期化できる。
 */
export function useModalState() {
  const [isPublicAuthOpen, setIsPublicAuthOpen] = createSignal(false)
  const [isAboutModalOpen, setIsAboutModalOpen] = createSignal(false)
  const [isDisclaimerModalOpen, setIsDisclaimerModalOpen] = createSignal(false)
  const [modalState, setModalState] = createSignal<ModalState>(null)
  const [deckModalState, setDeckModalState] = createSignal<DeckModalState>(null)
  const [sortModalGroup, setSortModalGroup] = createSignal<
    'pinned' | 'normal' | null
  >(null)
  const [lightboxImageId, setLightboxImageId] = createSignal<string | null>(
    null,
  )
  const [isWorkspaceModalOpen, setIsWorkspaceModalOpen] = createSignal(false)
  const [workspaceModalInitialEditId, setWorkspaceModalInitialEditId] =
    createSignal<string | null>(null)
  const [pendingWorkspaceMenuAction, setPendingWorkspaceMenuAction] =
    createSignal<(() => void) | null>(null)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = createSignal(false)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = createSignal(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = createSignal(false)
  const [isShortcutHelpOpen, setIsShortcutHelpOpen] = createSignal(false)

  const resolveReturnFocusNoteId = (
    current: ModalState,
  ): string | undefined => {
    if (!current) return undefined
    if (current.mode === 'focus') return current.noteId
    return current.returnFocusNoteId
  }

  /**
   * 現在のモーダル状態を閉じる。
   * フォーカスビューから遷移した編集・連結作成モーダルの場合は、戻り先カードが存在する限りフォーカスビューへ復帰する。
   */
  const handleCloseModalState = (hasNote?: (noteId: string) => boolean) => {
    const current = modalState()
    const returnFocusNoteId =
      current && current.mode !== 'focus'
        ? current.returnFocusNoteId
        : undefined
    if (returnFocusNoteId && (!hasNote || hasNote(returnFocusNoteId))) {
      setModalState({ mode: 'focus', noteId: returnFocusNoteId })
      return
    }
    setModalState(null)
  }
  const handleSelectFocusNote = (target: Note) =>
    setModalState({ mode: 'focus', noteId: target.id })
  const handleSelectEditNote = (target: Note) =>
    setModalState((prev) => {
      const returnFocusNoteId = resolveReturnFocusNoteId(prev)
      return returnFocusNoteId
        ? { mode: 'edit', noteId: target.id, returnFocusNoteId }
        : { mode: 'edit', noteId: target.id }
    })
  const handleStartCreateLinkedNote = (parentNote: Note) =>
    setModalState((prev) => {
      const returnFocusNoteId = resolveReturnFocusNoteId(prev)
      return returnFocusNoteId
        ? { mode: 'create', parentNote, returnFocusNoteId }
        : { mode: 'create', parentNote }
    })
  const handleOpenLightbox = (imageId: string) => setLightboxImageId(imageId)

  return {
    isPublicAuthOpen,
    setIsPublicAuthOpen,
    isAboutModalOpen,
    setIsAboutModalOpen,
    isDisclaimerModalOpen,
    setIsDisclaimerModalOpen,
    modalState,
    setModalState,
    deckModalState,
    setDeckModalState,
    sortModalGroup,
    setSortModalGroup,
    lightboxImageId,
    setLightboxImageId,
    isWorkspaceModalOpen,
    setIsWorkspaceModalOpen,
    workspaceModalInitialEditId,
    setWorkspaceModalInitialEditId,
    pendingWorkspaceMenuAction,
    setPendingWorkspaceMenuAction,
    isConfirmingDiscard,
    setIsConfirmingDiscard,
    isSidebarCollapsed,
    setIsSidebarCollapsed,
    isMobileSidebarOpen,
    setIsMobileSidebarOpen,
    isShortcutHelpOpen,
    setIsShortcutHelpOpen,
    handleCloseModalState,
    handleSelectFocusNote,
    handleSelectEditNote,
    handleStartCreateLinkedNote,
    handleOpenLightbox,
  }
}
