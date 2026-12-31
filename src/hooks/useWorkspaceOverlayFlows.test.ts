import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Note } from '../types'
import { useModalState } from './useModalState'
import { useWorkspaceOverlayFlows } from './useWorkspaceOverlayFlows'

function createNote(id: string, sort_order?: number): Note {
  return {
    id,
    user_id: 'user-1',
    content: `content-${id}`,
    tags: [],
    next_note_ids: [],
    color: 'default',
    is_pinned: false,
    sort_order,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }
}

describe('useWorkspaceOverlayFlows', () => {
  let mockBody: object
  let mockDocument: { body: object; activeElement: unknown }

  beforeEach(() => {
    mockBody = {}
    mockDocument = { body: mockBody, activeElement: mockBody }
    vi.stubGlobal('document', mockDocument)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('モーダル派生状態・オーバーレイ終了後のメイン領域フォーカス復帰が動作する', async () => {
    let dispose!: () => void
    const focusMock = vi.fn()
    const mainEl = { focus: focusMock } as unknown as HTMLDivElement
    const { modal, flows, setIsReadOnly } = createRoot((d) => {
      dispose = d
      const modal = useModalState()
      const note1 = createNote('note-1')
      const notes = () => [note1]
      const [isReadOnly, setIsReadOnly] = createSignal(false)
      const pendingImport = () => null
      const importError = () => null
      const pendingRemoteMigration = () => null
      const flows = useWorkspaceOverlayFlows({
        ...modal,
        notes,
        isReadOnly,
        canManageWorkspaces: () => true,
        activeWorkspaceId: () => 'ws-1',
        pendingImport,
        importError,
        pendingRemoteMigration,
        executeMigrationUploadLocal: vi.fn(async () => {}),
        executeMigrationUseRemote: vi.fn(async () => {}),
        selectWorkspace: vi.fn(),
        reloadWorkspaces: vi.fn(async () => {}),
        reload: vi.fn(async () => {}),
        discardPendingChanges: vi.fn(async () => {}),
        pushPendingChanges: vi.fn(async () => ({ status: 'committed' })),
        getMainScrollContainerEl: () => mainEl,
      })
      return { modal, flows, setIsReadOnly }
    })
    try {
      flush()
      expect(focusMock).toHaveBeenCalledTimes(1)
      expect(focusMock).toHaveBeenCalledWith({ preventScroll: true })
      expect(flows.isAnyModalOpen()).toBe(false)
      expect(flows.isOverlayOpen()).toBe(false)

      modal.setModalState({ mode: 'edit', noteId: 'note-1' })
      flush()
      expect(flows.activeNote()?.id).toBe('note-1')
      expect(flows.isModalOpen()).toBe(true)
      expect(flows.isAnyModalOpen()).toBe(true)
      expect(flows.isOverlayOpen()).toBe(true)

      setIsReadOnly(true)
      flush()
      expect(flows.isModalOpen()).toBe(false)

      modal.setModalState({ mode: 'focus', noteId: 'note-1' })
      flush()
      expect(flows.activeFocusNote()?.id).toBe('note-1')
      expect(flows.isFocusModalOpen()).toBe(true)

      modal.setModalState(null)
      flush()
      expect(flows.isOverlayOpen()).toBe(false)
      expect(focusMock).toHaveBeenCalledTimes(2)

      modal.setIsShortcutHelpOpen(true)
      flush()
      expect(flows.isAnyModalOpen()).toBe(false)
      expect(flows.isOverlayOpen()).toBe(true)

      modal.setIsShortcutHelpOpen(false)
      modal.setIsFontSettingsOpen(true)
      flush()
      expect(flows.isAnyModalOpen()).toBe(true)
      expect(flows.isOverlayOpen()).toBe(true)

      modal.setIsFontSettingsOpen(false)
      flush()
      expect(flows.isAnyModalOpen()).toBe(false)
      expect(flows.isOverlayOpen()).toBe(false)

      // 他要素にフォーカスがある場合はフォーカスを奪わない
      mockDocument.activeElement = {}
      modal.setIsShortcutHelpOpen(true)
      flush()
      modal.setIsShortcutHelpOpen(false)
      flush()
      expect(focusMock).toHaveBeenCalledTimes(3)
    } finally {
      dispose()
    }
  })

  it('設定起動・ワークスペースメニュー確認・マイグレーションを実行する', async () => {
    let dispose!: () => void
    const selectWorkspace = vi.fn()
    const reloadWorkspaces = vi.fn(async () => {})
    const reload = vi.fn(async () => {})
    const executeMigrationUploadLocal = vi.fn(
      async (cb: (id: string) => Promise<void>) => {
        await cb('ws-next')
      },
    )
    const executeMigrationUseRemote = vi.fn(async (cb: () => Promise<void>) => {
      await cb()
    })
    const discardPendingChanges = vi.fn(async () => {})
    const pushPendingChanges = vi.fn(async () => ({ status: 'committed' }))

    const { modal, flows, setIsReadOnly, setCanManageWorkspaces } = createRoot(
      (d) => {
        dispose = d
        const modal = useModalState()
        const noteA = createNote('a', 2)
        const noteB = createNote('b', 1)
        const [isReadOnly, setIsReadOnly] = createSignal(false)
        const [canManageWorkspaces, setCanManageWorkspaces] = createSignal(true)
        const flows = useWorkspaceOverlayFlows({
          ...modal,
          notes: () => [noteA, noteB],
          isReadOnly,
          canManageWorkspaces,
          activeWorkspaceId: () => 'ws-active',
          pendingImport: () => null,
          importError: () => null,
          pendingRemoteMigration: () => null,
          executeMigrationUploadLocal,
          executeMigrationUseRemote,
          selectWorkspace,
          reloadWorkspaces,
          reload,
          discardPendingChanges,
          pushPendingChanges,
          getMainScrollContainerEl: () => undefined,
        })
        return { modal, flows, setIsReadOnly, setCanManageWorkspaces }
      },
    )
    try {
      flows.handleOpenStorageOrAuthSettings()
      flush()
      expect(modal.workspaceModalInitialEditId()).toBe('ws-active')
      expect(modal.isWorkspaceModalOpen()).toBe(true)

      modal.setIsWorkspaceModalOpen(false)
      setCanManageWorkspaces(false)
      flush()
      flows.handleOpenStorageOrAuthSettings()
      flush()
      expect(modal.isWorkspaceModalOpen()).toBe(false)

      setIsReadOnly(true)
      flush()
      flows.handleOpenStorageOrAuthSettings()
      flush()
      expect(modal.isPublicAuthOpen()).toBe(true)

      modal.setIsConfirmingDiscard(true)
      flush()
      await flows.handleConfirmDiscardPendingChanges()
      flush()
      expect(discardPendingChanges).toHaveBeenCalledTimes(1)
      expect(modal.isConfirmingDiscard()).toBe(false)

      const menuAction1 = vi.fn()
      modal.setPendingWorkspaceMenuAction(() => menuAction1)
      flush()
      await flows.handleDiscardAndContinueWorkspaceMenu()
      flush()
      expect(discardPendingChanges).toHaveBeenCalledTimes(2)
      expect(modal.pendingWorkspaceMenuAction()).toBeNull()
      expect(menuAction1).toHaveBeenCalledTimes(1)

      const menuAction2 = vi.fn()
      modal.setPendingWorkspaceMenuAction(() => menuAction2)
      flush()
      await flows.handleSyncAndContinueWorkspaceMenu()
      flush()
      expect(pushPendingChanges).toHaveBeenCalledTimes(1)
      expect(modal.pendingWorkspaceMenuAction()).toBeNull()
      expect(menuAction2).toHaveBeenCalledTimes(1)

      pushPendingChanges.mockResolvedValueOnce({ status: 'conflict' })
      const menuAction3 = vi.fn()
      modal.setPendingWorkspaceMenuAction(() => menuAction3)
      flush()
      await flows.handleSyncAndContinueWorkspaceMenu()
      flush()
      expect(menuAction3).not.toHaveBeenCalled()

      await flows.handleMigrationUploadLocal()
      expect(selectWorkspace).toHaveBeenCalledWith('ws-next')
      expect(reloadWorkspaces).toHaveBeenCalledTimes(1)
      expect(reload).toHaveBeenCalledTimes(1)

      await flows.handleMigrationUseRemote()
      expect(reloadWorkspaces).toHaveBeenCalledTimes(2)
      expect(reload).toHaveBeenCalledTimes(2)
    } finally {
      dispose()
    }
  })

  it('Tauri 版では isReadOnly でも PublicAuthModal を経由せずリモート設定モーダルを直接開く', () => {
    let dispose!: () => void
    const { modal, flows, setIsReadOnly, setCanManageWorkspaces } = createRoot(
      (d) => {
        dispose = d
        const modal = useModalState()
        const [isReadOnly, setIsReadOnly] = createSignal(true)
        const [canManageWorkspaces, setCanManageWorkspaces] = createSignal(true)
        const flows = useWorkspaceOverlayFlows({
          ...modal,
          notes: () => [],
          isReadOnly,
          canManageWorkspaces,
          isTauri: () => true,
          activeWorkspaceId: () => 'ws-remote',
          pendingImport: () => null,
          importError: () => null,
          pendingRemoteMigration: () => null,
          executeMigrationUploadLocal: vi.fn(async () => {}),
          executeMigrationUseRemote: vi.fn(async () => {}),
          selectWorkspace: vi.fn(),
          reloadWorkspaces: vi.fn(async () => {}),
          reload: vi.fn(async () => {}),
          discardPendingChanges: vi.fn(async () => {}),
          pushPendingChanges: vi.fn(async () => ({ status: 'committed' })),
          getMainScrollContainerEl: () => undefined,
        })
        return { modal, flows, setIsReadOnly, setCanManageWorkspaces }
      },
    )
    try {
      flows.handleOpenStorageOrAuthSettings()
      flush()
      expect(modal.isPublicAuthOpen()).toBe(false)
      expect(modal.workspaceModalInitialEditId()).toBe('ws-remote')
      expect(modal.isWorkspaceModalOpen()).toBe(true)

      modal.setIsWorkspaceModalOpen(false)
      setIsReadOnly(true)
      setCanManageWorkspaces(false)
      flush()
      flows.handleOpenStorageOrAuthSettings()
      flush()
      expect(modal.isPublicAuthOpen()).toBe(false)
      expect(modal.isWorkspaceModalOpen()).toBe(false)
    } finally {
      dispose()
    }
  })
})
