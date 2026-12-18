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

  const handleCloseModalState = () => setModalState(null)
  const handleSelectFocusNote = (target: Note) =>
    setModalState({ mode: 'focus', noteId: target.id })
  const handleSelectEditNote = (target: Note) =>
    setModalState({ mode: 'edit', noteId: target.id })
  const handleStartCreateLinkedNote = (parentNote: Note) =>
    setModalState({ mode: 'create', parentNote })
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
