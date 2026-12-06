import { Suspense, lazy, type ComponentProps } from 'react'
import type { ByosConfig } from '../../byos'
import type { ImportedData } from '../../domain'
import type { WorkspaceConflictState } from '../../hooks'
import type { ImageStore } from '../../storage/imageStore'
import type {
  Deck,
  Note,
  Tag,
  WorkspaceMeta,
} from '../../types'
import { ModalLoadingFallback } from '../layout/LoadingStates'
import type { DeckModal as DeckModalType } from './DeckModal'
import type { NoteWriteModal as NoteWriteModalType } from './NoteWriteModal'
import type { WorkspaceModal as WorkspaceModalType } from './WorkspaceModal'

const ImageLightboxModal = lazy(() =>
  import('./ImageLightboxModal').then((m) => ({
    default: m.ImageLightboxModal,
  })),
)
const NoteWriteModal = lazy(() =>
  import('./NoteWriteModal').then((m) => ({
    default: m.NoteWriteModal,
  })),
)
const NoteChainFocusModal = lazy(() =>
  import('./NoteChainFocusModal').then((m) => ({
    default: m.NoteChainFocusModal,
  })),
)
const NoteSortOrderModal = lazy(() =>
  import('./NoteSortOrderModal').then((m) => ({
    default: m.NoteSortOrderModal,
  })),
)
const StorageSettingsModal = lazy(() =>
  import('./StorageSettingsModal').then((m) => ({
    default: m.StorageSettingsModal,
  })),
)
const AboutModal = lazy(() =>
  import('./AboutModal').then((m) => ({
    default: m.AboutModal,
  })),
)
const DisclaimerModal = lazy(() =>
  import('./DisclaimerModal').then((m) => ({
    default: m.DisclaimerModal,
  })),
)
const ImportConfirmModal = lazy(() =>
  import('./ImportConfirmModal').then((m) => ({
    default: m.ImportConfirmModal,
  })),
)
const WorkspaceModal = lazy(() =>
  import('./WorkspaceModal').then((m) => ({
    default: m.WorkspaceModal,
  })),
)
const DeckModal = lazy(() =>
  import('./DeckModal').then((m) => ({
    default: m.DeckModal,
  })),
)
const ShortcutHelpModal = lazy(() =>
  import('./ShortcutHelpModal').then((m) => ({
    default: m.ShortcutHelpModal,
  })),
)

export type ModalState =
  | { mode: 'create'; parentNote?: Note }
  | { mode: 'edit'; noteId: string }
  | { mode: 'focus'; noteId: string }
  | null

export type DeckModalState =
  | { mode: 'create' }
  | { mode: 'edit'; deckId: string }
  | null

export interface AppModalsProps {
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
  noteDateFormat?: string
  onCommitCreateNote: ComponentProps<typeof NoteWriteModalType>['onCommitCreate']
  onCommitCreateLinkedNote: ComponentProps<
    typeof NoteWriteModalType
  >['onCommitCreateLinked']
  onCommitUpdateNote: ComponentProps<typeof NoteWriteModalType>['onCommitUpdate']
  onCommitDeleteNote: ComponentProps<typeof NoteWriteModalType>['onCommitDelete']
  onAcceptRemoteConflict: (
    remoteNotes: Note[],
    remoteTags: Tag[],
    remoteRevision: string | null,
  ) => Promise<void>

  isStorageSettingsOpen: boolean
  byosConfig: ByosConfig
  isAuthenticated: boolean
  hasPendingChanges?: boolean
  onExportBackupZip?: () => Promise<void>
  onSaveByosConfig: (config: ByosConfig) => void
  onLogin: () => void
  onLogout: () => void
  onCloseStorageSettings: () => void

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

  isWorkspaceModalOpen: boolean
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  workspaceConflict: WorkspaceConflictState | null
  onSelectWorkspace: (workspaceId: string) => void
  onCreateWorkspace: ComponentProps<typeof WorkspaceModalType>['onCreateWorkspace']
  onUpdateWorkspace: ComponentProps<typeof WorkspaceModalType>['onUpdateWorkspace']
  onDeleteWorkspace: (workspaceId: string) => Promise<void>
  onAcceptRemoteWorkspaceConflict: () => Promise<void>
  onOverwriteWorkspaceConflict: () => Promise<void>
  onCloseWorkspaceModal: () => void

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
  onCloseShortcutHelp: () => void
}

/**
 * アプリケーション全体の遅延ロードモーダル群を単一 Suspense 境界内で管理するコンテナ。
 * 11 個の lazy 定義は再レンダー時の Suspense 再発火を防ぐためモジュールトップレベルに固定している。
 */
export function AppModals({
  isReadOnly,
  modalState,
  isFocusModalOpen,
  activeFocusNote,
  isModalOpen,
  activeNote,
  modalAllNotes,
  selectedTags,
  tags,
  revision,
  imageStore,
  getImageBlob,
  onCloseModalState,
  onSelectFocusNote,
  onSelectEditNote,
  onShareNote,
  isShareDisabled = false,
  onStartCreateLinkedNote,
  onCopyNoteContent,
  onSelectTag,
  onOpenLightbox,
  showNoteDate,
  noteDateFormat,
  onCommitCreateNote,
  onCommitCreateLinkedNote,
  onCommitUpdateNote,
  onCommitDeleteNote,
  onAcceptRemoteConflict,
  isStorageSettingsOpen,
  byosConfig,
  isAuthenticated,
  hasPendingChanges,
  onExportBackupZip,
  onSaveByosConfig,
  onLogin,
  onLogout,
  onCloseStorageSettings,
  isAboutModalOpen,
  onOpenDisclaimer,
  onCloseAboutModal,
  isDisclaimerModalOpen,
  onCloseDisclaimerModal,
  pendingImport,
  importError,
  isImporting,
  onConfirmImport,
  onCancelPendingImport,
  onClearImportError,
  isWorkspaceModalOpen,
  workspaces,
  activeWorkspaceId,
  workspaceConflict,
  onSelectWorkspace,
  onCreateWorkspace,
  onUpdateWorkspace,
  onDeleteWorkspace,
  onAcceptRemoteWorkspaceConflict,
  onOverwriteWorkspaceConflict,
  onCloseWorkspaceModal,
  sortModalGroup,
  sortModalNotes,
  onSaveSortOrder,
  onCloseSortModal,
  lightboxImageId,
  onCloseLightbox,
  deckModalState,
  decks,
  onSaveDeck,
  onDeleteDeck,
  onCloseDeckModal,
  isShortcutHelpOpen,
  onCloseShortcutHelp,
}: AppModalsProps) {
  return (
    <Suspense fallback={<ModalLoadingFallback />}>
      {/* 付箋クリック時: 連結フォーカスビュー */}
      {isFocusModalOpen && activeFocusNote && (
        <NoteChainFocusModal
          note={activeFocusNote}
          allNotes={modalAllNotes}
          loadImageBlob={getImageBlob}
          isReadOnly={isReadOnly}
          isShareDisabled={isShareDisabled}
          onClose={onCloseModalState}
          onSelectNote={onSelectFocusNote}
          onShareNote={onShareNote}
          onEditNote={onSelectEditNote}
          onCreateLinkedNote={onStartCreateLinkedNote}
          onCopyNote={onCopyNoteContent}
          onTagClick={onSelectTag}
          onImageClick={onOpenLightbox}
          showNoteDate={showNoteDate}
          noteDateFormat={noteDateFormat}
        />
      )}

      {/* 付箋作成・詳細編集モーダル */}
      {isModalOpen && (
        <NoteWriteModal
          note={modalState?.mode === 'edit' ? activeNote : null}
          parentNote={
            modalState?.mode === 'create'
              ? (modalState.parentNote ?? null)
              : null
          }
          defaultTags={selectedTags}
          allNotes={modalAllNotes}
          allTags={tags}
          currentRevision={revision}
          imageStore={imageStore}
          loadImageBlob={getImageBlob}
          onClose={onCloseModalState}
          onSelectNote={onSelectEditNote}
          onStartCreateLinkedNote={onStartCreateLinkedNote}
          onCommitCreate={onCommitCreateNote}
          onCommitCreateLinked={onCommitCreateLinkedNote}
          onCommitUpdate={onCommitUpdateNote}
          onCommitDelete={onCommitDeleteNote}
          onAcceptRemoteConflict={onAcceptRemoteConflict}
        />
      )}

      {/* 保存先・外部連携設定モーダル */}
      {isStorageSettingsOpen && (
        <StorageSettingsModal
          config={byosConfig}
          isAuthenticated={isAuthenticated}
          hasPendingChanges={hasPendingChanges}
          onExportBackupZip={onExportBackupZip}
          onSaveByosConfig={onSaveByosConfig}
          onLogin={onLogin}
          onLogout={onLogout}
          onClose={onCloseStorageSettings}
        />
      )}

      {/* アプリ情報モーダル */}
      {isAboutModalOpen && (
        <AboutModal
          onOpenDisclaimer={onOpenDisclaimer}
          onClose={onCloseAboutModal}
        />
      )}

      {/* 免責事項モーダル */}
      {isDisclaimerModalOpen && (
        <DisclaimerModal onClose={onCloseDisclaimerModal} />
      )}

      {/* データインポート確認・エラーモーダル */}
      {(pendingImport !== null || importError !== null) && (
        <ImportConfirmModal
          pendingImport={pendingImport}
          importError={importError}
          config={byosConfig}
          isAuthenticated={isAuthenticated}
          isImporting={isImporting}
          onConfirmImport={onConfirmImport}
          onCancelPendingImport={onCancelPendingImport}
          onClearImportError={onClearImportError}
        />
      )}

      {/* ワークスペース管理モーダル */}
      {!isReadOnly && isWorkspaceModalOpen && (
        <WorkspaceModal
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          workspaceConflict={workspaceConflict}
          onSelectWorkspace={onSelectWorkspace}
          onCreateWorkspace={onCreateWorkspace}
          onUpdateWorkspace={onUpdateWorkspace}
          onDeleteWorkspace={onDeleteWorkspace}
          onAcceptRemoteConflict={onAcceptRemoteWorkspaceConflict}
          onOverwriteConflict={onOverwriteWorkspaceConflict}
          onClose={onCloseWorkspaceModal}
        />
      )}

      {/* カスタム並び替えモーダル */}
      {!isReadOnly && sortModalGroup !== null && (
        <NoteSortOrderModal
          title={
            sortModalGroup === 'pinned'
              ? 'ピン留め付箋の並び順を編集'
              : '通常付箋の並び順を編集'
          }
          notes={sortModalNotes}
          onSave={(orderedIds, isDirty) =>
            onSaveSortOrder(sortModalGroup, orderedIds, isDirty)
          }
          onClose={onCloseSortModal}
        />
      )}

      {/* 添付画像ライトボックス */}
      {lightboxImageId && (
        <ImageLightboxModal
          imageId={lightboxImageId}
          loadImageBlob={getImageBlob}
          onClose={onCloseLightbox}
        />
      )}

      {/* デッキ作成・編集モーダル */}
      {!isReadOnly && deckModalState && (
        <DeckModal
          mode={deckModalState.mode}
          deck={
            deckModalState.mode === 'edit'
              ? decks.find((d) => d.id === deckModalState.deckId)
              : undefined
          }
          allDecks={decks}
          availableTags={tags}
          onSubmit={async (input) => {
            await onSaveDeck(input)
          }}
          onDelete={onDeleteDeck}
          onClose={onCloseDeckModal}
        />
      )}

      {/* キーボードショートカット一覧モーダル */}
      {isShortcutHelpOpen && (
        <ShortcutHelpModal onClose={onCloseShortcutHelp} />
      )}
    </Suspense>
  )
}
