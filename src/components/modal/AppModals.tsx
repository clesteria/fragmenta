import { lazy, Show, Suspense, type ComponentProps } from 'solid-js'
import type { ByosConfig } from '../../byos'
import type { ImportedData } from '../../domain'
import type { Locale } from '../../domain/i18n'
import type { WorkspaceConflictState } from '../../hooks'
import type { ImageStore } from '../../storage/imageStore'
import type { Deck, Note, Tag, WorkspaceMeta } from '../../types'
import { ModalLoadingFallback } from '../layout/LoadingStates'
import type { DeckModal as DeckModalType } from './DeckModal'
import type { CardWriteModal as CardWriteModalType } from './CardWriteModal'
import type { WorkspaceModal as WorkspaceModalType } from './WorkspaceModal'

const loadViewerModals = () => import('./viewerModals')
const loadEditorBundle = () => import('./editorBundle')
const loadWorkspaceBundle = () => import('./workspaceBundle')

const ImageLightboxModal = lazy(() =>
  loadViewerModals().then((m) => ({
    default: m.ImageLightboxModal,
  })),
)
const CardWriteModal = lazy(() =>
  loadEditorBundle().then((m) => ({
    default: m.CardWriteModal,
  })),
)
const CardChainFocusModal = lazy(() =>
  import('./CardChainFocusModal').then((m) => ({
    default: m.CardChainFocusModal,
  })),
)
const CardSortOrderModal = lazy(() =>
  loadEditorBundle().then((m) => ({
    default: m.CardSortOrderModal,
  })),
)
const PublicAuthModal = lazy(() =>
  loadViewerModals().then((m) => ({
    default: m.PublicAuthModal,
  })),
)
const WorkspaceSwitchConfirmModal = lazy(() =>
  loadWorkspaceBundle().then((m) => ({
    default: m.WorkspaceSwitchConfirmModal,
  })),
)
const AboutModal = lazy(() =>
  loadViewerModals().then((m) => ({
    default: m.AboutModal,
  })),
)
const DisclaimerModal = lazy(() =>
  loadViewerModals().then((m) => ({
    default: m.DisclaimerModal,
  })),
)
const ImportConfirmModal = lazy(() =>
  loadWorkspaceBundle().then((m) => ({
    default: m.ImportConfirmModal,
  })),
)
const WorkspaceModal = lazy(() =>
  loadWorkspaceBundle().then((m) => ({
    default: m.WorkspaceModal,
  })),
)
const DeckModal = lazy(() =>
  loadWorkspaceBundle().then((m) => ({
    default: m.DeckModal,
  })),
)
const ShortcutHelpModal = lazy(() =>
  loadViewerModals().then((m) => ({
    default: m.ShortcutHelpModal,
  })),
)

export type ModalState =
  | { mode: 'create'; parentNote?: Note; returnFocusNoteId?: string }
  | { mode: 'edit'; noteId: string; returnFocusNoteId?: string }
  | { mode: 'focus'; noteId: string }
  | null

export type DeckModalState =
  { mode: 'create' } | { mode: 'edit'; deckId: string } | null

export interface AppModalsProps {
  locale?: Locale
  isReadOnly: boolean
  modalState: ModalState
  isFocusModalOpen: boolean
  activeFocusNote: Note | null
  isModalOpen: boolean
  activeNote: Note | null
  modalAllNotes: Note[]
  selectedTags: Tag[]
  tags: Tag[]
  revision: string | null
  imageStore: ImageStore
  getImageBlob: (imageId: string) => Promise<Blob | null>
  onCloseModalState: () => void
  onSelectFocusNote: (note: Note) => void
  onSelectEditNote: (note: Note) => void
  onShareNote?: (note: Note) => void
  isShareDisabled?: boolean
  onStartCreateLinkedNote: (parentNote: Note) => void
  onCopyNoteContent: (note: Note) => void
  onSelectTag: (tagName: string) => void
  onOpenLightbox: (imageId: string) => void
  showNoteDate?: boolean
  focusNoteDateFormat?: string
  onCommitCreateNote: ComponentProps<
    typeof CardWriteModalType
  >['onCommitCreate']
  onCommitCreateLinkedNote: ComponentProps<
    typeof CardWriteModalType
  >['onCommitCreateLinked']
  onCommitUpdateNote: ComponentProps<
    typeof CardWriteModalType
  >['onCommitUpdate']
  onCommitDeleteNote: ComponentProps<
    typeof CardWriteModalType
  >['onCommitDelete']
  onAcceptRemoteConflict: (
    remoteNotes: Note[],
    remoteTags: Tag[],
    remoteRevision: string | null,
  ) => Promise<void>

  isPublicAuthOpen: boolean
  byosConfig: ByosConfig
  isAuthenticated: boolean
  onSaveByosConfig: (config: ByosConfig) => void
  onLogin: () => void
  onLogout: () => void
  onClosePublicAuth: () => void

  isAboutModalOpen: boolean
  onOpenDisclaimer: () => void
  onCloseAboutModal: () => void

  isDisclaimerModalOpen: boolean
  onCloseDisclaimerModal: () => void

  pendingImport: ImportedData | null
  importError: string | null
  isImporting: boolean
  onConfirmImport: (target: 'local' | 'remote') => void
  onCancelPendingImport: () => void
  onClearImportError: () => void

  workspacesEnabled?: boolean
  isWorkspaceModalOpen: boolean
  initialEditWorkspaceId?: string | null
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  workspaceConflict: WorkspaceConflictState | null
  onSelectWorkspace: (workspaceId: string) => void
  onCreateWorkspace: ComponentProps<
    typeof WorkspaceModalType
  >['onCreateWorkspace']
  onConnectRemoteById?: ComponentProps<
    typeof WorkspaceModalType
  >['onConnectRemoteById']
  onUpdateWorkspace: ComponentProps<
    typeof WorkspaceModalType
  >['onUpdateWorkspace']
  onDeleteWorkspace: (workspaceId: string) => Promise<void>
  onAfterSaveByosConfig: ComponentProps<
    typeof WorkspaceModalType
  >['onAfterSaveByosConfig']
  onAcceptRemoteWorkspaceConflict: () => Promise<void>
  onOverwriteWorkspaceConflict: () => Promise<void>
  onExportAllWorkspaces?: () => Promise<void>
  onCloseWorkspaceModal: () => void

  isWorkspaceMenuConfirmOpen: boolean
  canSyncBeforeSwitch: boolean
  onDiscardAndContinueWorkspaceMenu: () => Promise<void>
  onSyncAndContinueWorkspaceMenu: () => Promise<void>
  onCancelWorkspaceMenuConfirm: () => void

  sortModalGroup: 'pinned' | 'normal' | null
  sortModalNotes: Note[]
  onSaveSortOrder: (
    group: 'pinned' | 'normal',
    orderedIds: string[],
    isDirty: boolean,
  ) => Promise<void>
  onCloseSortModal: () => void

  lightboxImageId: string | null
  onCloseLightbox: () => void

  deckModalState: DeckModalState
  decks: Deck[]
  onSaveDeck: (
    input: Parameters<ComponentProps<typeof DeckModalType>['onSubmit']>[0],
  ) => Promise<unknown>
  onDeleteDeck: ComponentProps<typeof DeckModalType>['onDelete']
  onCloseDeckModal: () => void

  isShortcutHelpOpen: boolean
  shareLinkEnabled?: boolean
  onCloseShortcutHelp: () => void
}

/**
 * アプリケーション全体の遅延ロードモーダル群を単一 Suspense 境界内で管理するコンテナ。
 */
export function AppModals(props: AppModalsProps) {
  return (
    <Suspense fallback={<ModalLoadingFallback />}>
      <Show when={props.isFocusModalOpen && props.activeFocusNote}>
        {(focusNote) => (
          <CardChainFocusModal
            note={focusNote()}
            allNotes={props.modalAllNotes}
            loadImageBlob={props.getImageBlob}
            isReadOnly={props.isReadOnly}
            isShareDisabled={props.isShareDisabled ?? false}
            onClose={props.onCloseModalState}
            onSelectNote={props.onSelectFocusNote}
            onShareNote={props.onShareNote}
            onEditNote={props.onSelectEditNote}
            onCreateLinkedNote={props.onStartCreateLinkedNote}
            onCopyNote={props.onCopyNoteContent}
            onTagClick={props.onSelectTag}
            onImageClick={props.onOpenLightbox}
            showNoteDate={props.showNoteDate}
            focusNoteDateFormat={props.focusNoteDateFormat}
          />
        )}
      </Show>

      <Show when={props.isModalOpen}>
        <CardWriteModal
          locale={props.locale}
          note={props.modalState?.mode === 'edit' ? props.activeNote : null}
          parentNote={
            props.modalState?.mode === 'create'
              ? (props.modalState.parentNote ?? null)
              : null
          }
          defaultTags={props.selectedTags}
          allNotes={props.modalAllNotes}
          allTags={props.tags}
          currentRevision={props.revision}
          imageStore={props.imageStore}
          loadImageBlob={props.getImageBlob}
          onClose={props.onCloseModalState}
          onSelectNote={props.onSelectEditNote}
          onCommitCreate={props.onCommitCreateNote}
          onCommitCreateLinked={props.onCommitCreateLinkedNote}
          onCommitUpdate={props.onCommitUpdateNote}
          onCommitDelete={props.onCommitDeleteNote}
          onAcceptRemoteConflict={props.onAcceptRemoteConflict}
        />
      </Show>

      <Show when={props.isPublicAuthOpen}>
        <PublicAuthModal
          locale={props.locale}
          config={props.byosConfig}
          isAuthenticated={props.isAuthenticated}
          onSaveByosConfig={props.onSaveByosConfig}
          onLogin={props.onLogin}
          onLogout={props.onLogout}
          onClose={props.onClosePublicAuth}
        />
      </Show>

      <Show when={props.isAboutModalOpen}>
        <AboutModal
          onOpenDisclaimer={props.onOpenDisclaimer}
          onClose={props.onCloseAboutModal}
        />
      </Show>

      <Show when={props.isDisclaimerModalOpen}>
        <DisclaimerModal
          locale={props.locale}
          onClose={props.onCloseDisclaimerModal}
        />
      </Show>

      <Show when={props.pendingImport !== null || props.importError !== null}>
        <ImportConfirmModal
          locale={props.locale}
          pendingImport={props.pendingImport}
          importError={props.importError}
          config={props.byosConfig}
          activeWorkspaceId={props.activeWorkspaceId}
          isAuthenticated={props.isAuthenticated}
          isImporting={props.isImporting}
          onConfirmImport={props.onConfirmImport}
          onCancelPendingImport={props.onCancelPendingImport}
          onClearImportError={props.onClearImportError}
        />
      </Show>

      <Show
        when={
          !props.isReadOnly &&
          props.workspacesEnabled !== false &&
          props.isWorkspaceModalOpen
        }
      >
        <WorkspaceModal
          locale={props.locale}
          workspaces={props.workspaces}
          activeWorkspaceId={props.activeWorkspaceId}
          initialEditWorkspaceId={props.initialEditWorkspaceId}
          directEditOnly={Boolean(props.initialEditWorkspaceId)}
          workspaceConflict={props.workspaceConflict}
          onSelectWorkspace={props.onSelectWorkspace}
          onCreateWorkspace={props.onCreateWorkspace}
          onConnectRemoteById={props.onConnectRemoteById}
          onUpdateWorkspace={props.onUpdateWorkspace}
          onDeleteWorkspace={props.onDeleteWorkspace}
          onAfterSaveByosConfig={props.onAfterSaveByosConfig}
          onLogin={props.onLogin}
          onLogout={props.onLogout}
          onAcceptRemoteConflict={props.onAcceptRemoteWorkspaceConflict}
          onOverwriteConflict={props.onOverwriteWorkspaceConflict}
          onExportAllWorkspaces={props.onExportAllWorkspaces}
          onClose={props.onCloseWorkspaceModal}
        />
      </Show>

      <Show when={props.isWorkspaceMenuConfirmOpen}>
        <WorkspaceSwitchConfirmModal
          locale={props.locale}
          canSync={props.canSyncBeforeSwitch}
          onDiscardAndSwitch={props.onDiscardAndContinueWorkspaceMenu}
          onSyncAndSwitch={props.onSyncAndContinueWorkspaceMenu}
          onCancel={props.onCancelWorkspaceMenuConfirm}
        />
      </Show>

      <Show when={!props.isReadOnly && props.sortModalGroup}>
        {(group) => (
          <CardSortOrderModal
            locale={props.locale}
            title={
              group() === 'pinned'
                ? 'Edit pinned card order'
                : 'Edit normal card order'
            }
            ariaLabel={
              group() === 'pinned'
                ? 'Edit pinned card order'
                : 'Edit normal card order'
            }
            notes={props.sortModalNotes}
            onSave={(orderedIds, isDirty) =>
              props.onSaveSortOrder(group(), orderedIds, isDirty)
            }
            onClose={props.onCloseSortModal}
          />
        )}
      </Show>

      <Show when={props.lightboxImageId}>
        {(imgId) => (
          <ImageLightboxModal
            imageId={imgId()}
            loadImageBlob={props.getImageBlob}
            onClose={props.onCloseLightbox}
          />
        )}
      </Show>

      <Show when={!props.isReadOnly && props.deckModalState}>
        {(dmState) => (
          <DeckModal
            locale={props.locale}
            mode={dmState().mode}
            deck={
              dmState().mode === 'edit'
                ? props.decks.find(
                    (d) =>
                      d.id ===
                      (dmState() as { mode: 'edit'; deckId: string }).deckId,
                  )
                : undefined
            }
            allDecks={props.decks}
            availableTags={props.tags}
            onSubmit={(input) => props.onSaveDeck(input).then(() => undefined)}
            onDelete={props.onDeleteDeck}
            onClose={props.onCloseDeckModal}
          />
        )}
      </Show>

      <Show when={props.isShortcutHelpOpen}>
        <ShortcutHelpModal
          shareLinkEnabled={props.shareLinkEnabled}
          onClose={props.onCloseShortcutHelp}
        />
      </Show>
    </Suspense>
  )
}
