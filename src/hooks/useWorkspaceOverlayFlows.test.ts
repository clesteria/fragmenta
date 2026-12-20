import { createRoot, createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Note } from '../types'
import { useModalState } from './useModalState'
import { useWorkspaceOverlayFlows } from './useWorkspaceOverlayFlows'

function createNote(
  id: string,
  sort_order?: number,
  pinned_sort_order?: number,
): Note {
  return {
    id,
    user_id: 'user-1',
    content: `content-${id}`,
    tags: [],
    next_note_ids: [],
    color: 'default',
    is_pinned: false,
    sort_order,
    pinned_sort_order,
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
    await createRoot(async (dispose) => {
      try {
        const modal = useModalState()
        const note1 = createNote('note-1')
        const [notes] = createSignal<Note[]>([note1])
        const [isReadOnly, setIsReadOnly] = createSignal(false)
        const [pendingImport] = createSignal<unknown | null>(null)
        const [importError] = createSignal<unknown | null>(null)
        const [pendingRemoteMigration] = createSignal<unknown | null>(null)
        const [pendingRemoteConnectMissing] = createSignal<unknown | null>(null)
        const focusMock = vi.fn()
        const mainEl = { focus: focusMock } as unknown as HTMLDivElement

        const flows = useWorkspaceOverlayFlows({
          ...modal,
          notes,
          pinnedChains: () => [],
          normalChains: () => [[note1]],
          isReadOnly,
          canManageWorkspaces: () => true,
          activeWorkspaceId: () => 'ws-1',
          pendingImport,
          importError,
          pendingRemoteMigration,
          pendingRemoteConnectMissing,
          executeMigrationUploadLocal: vi.fn(async () => {}),
          executeMigrationUseRemote: vi.fn(async () => {}),
          selectWorkspace: vi.fn(),
          reloadWorkspaces: vi.fn(async () => {}),
          reload: vi.fn(async () => {}),
          updateNoteOrders: vi.fn(async () => {}),
          updateSortPrefs: vi.fn(),
          discardPendingChanges: vi.fn(async () => {}),
          pushPendingChanges: vi.fn(async () => ({ status: 'committed' })),
          getMainScrollContainerEl: () => mainEl,
        })

        await Promise.resolve()
        expect(focusMock).toHaveBeenCalledTimes(1)
        expect(focusMock).toHaveBeenCalledWith({ preventScroll: true })
        expect(flows.isAnyModalOpen()).toBe(false)
        expect(flows.isOverlayOpen()).toBe(false)

        modal.setModalState({ mode: 'edit', noteId: 'note-1' })
        await Promise.resolve()
        expect(flows.activeNote()?.id).toBe('note-1')
        expect(flows.isModalOpen()).toBe(true)
        expect(flows.isAnyModalOpen()).toBe(true)
        expect(flows.isOverlayOpen()).toBe(true)

        setIsReadOnly(true)
        expect(flows.isModalOpen()).toBe(false)

        modal.setModalState({ mode: 'focus', noteId: 'note-1' })
        expect(flows.activeFocusNote()?.id).toBe('note-1')
        expect(flows.isFocusModalOpen()).toBe(true)

        modal.setModalState(null)
        await Promise.resolve()
        expect(flows.isOverlayOpen()).toBe(false)
        expect(focusMock).toHaveBeenCalledTimes(2)

        modal.setIsShortcutHelpOpen(true)
        await Promise.resolve()
        expect(flows.isAnyModalOpen()).toBe(false)
        expect(flows.isOverlayOpen()).toBe(true)

        // 他要素にフォーカスがある場合はフォーカスを奪わない
        mockDocument.activeElement = {}
        modal.setIsShortcutHelpOpen(false)
        await Promise.resolve()
        expect(focusMock).toHaveBeenCalledTimes(2)
      } finally {
        dispose()
      }
    })
  })

  it('ソート対象・保存・設定起動・ワークスペースメニュー確認・マイグレーションを実行する', async () => {
    await createRoot(async (dispose) => {
      try {
        const modal = useModalState()
        const noteA = createNote('a', 2, 2)
        const noteB = createNote('b', 1, 1)
        const [isReadOnly, setIsReadOnly] = createSignal(false)
        const [canManageWorkspaces, setCanManageWorkspaces] = createSignal(true)

        const selectWorkspace = vi.fn()
        const reloadWorkspaces = vi.fn(async () => {})
        const reload = vi.fn(async () => {})
        const executeMigrationUploadLocal = vi.fn(
          async (cb: (id: string) => Promise<void>) => {
            await cb('ws-next')
          },
        )
        const executeMigrationUseRemote = vi.fn(
          async (cb: () => Promise<void>) => {
            await cb()
          },
        )
        const updateNoteOrders = vi.fn(async () => {})
        const updateSortPrefs = vi.fn()
        const discardPendingChanges = vi.fn(async () => {})
        const pushPendingChanges = vi.fn(async () => ({ status: 'committed' }))

        const flows = useWorkspaceOverlayFlows({
          ...modal,
          notes: () => [noteA, noteB],
          pinnedChains: () => [[noteA], [noteB]],
          normalChains: () => [[noteB]],
          isReadOnly,
          canManageWorkspaces,
          activeWorkspaceId: () => 'ws-active',
          pendingImport: () => null,
          importError: () => null,
          pendingRemoteMigration: () => null,
          pendingRemoteConnectMissing: () => null,
          executeMigrationUploadLocal,
          executeMigrationUseRemote,
          selectWorkspace,
          reloadWorkspaces,
          reload,
          updateNoteOrders,
          updateSortPrefs,
          discardPendingChanges,
          pushPendingChanges,
          getMainScrollContainerEl: () => undefined,
        })

        expect(flows.sortModalNotes()).toEqual([])
        modal.setSortModalGroup('pinned')
        expect(flows.sortModalNotes().map((n) => n.id)).toEqual(['b', 'a'])

        await flows.handleSaveSortOrder('pinned', ['a', 'b'], true)
        expect(updateNoteOrders).toHaveBeenCalledWith('pinned', ['a', 'b'])
        expect(updateSortPrefs).toHaveBeenCalledWith({ pinned: 'custom' })

        await flows.handleSaveSortOrder('normal', ['b'], false)
        expect(updateNoteOrders).toHaveBeenCalledTimes(1)
        expect(updateSortPrefs).toHaveBeenLastCalledWith({ normal: 'custom' })

        flows.handleOpenStorageOrAuthSettings()
        expect(modal.workspaceModalInitialEditId()).toBe('ws-active')
        expect(modal.isWorkspaceModalOpen()).toBe(true)

        modal.setIsWorkspaceModalOpen(false)
        setCanManageWorkspaces(false)
        flows.handleOpenStorageOrAuthSettings()
        expect(modal.isWorkspaceModalOpen()).toBe(false)

        setIsReadOnly(true)
        flows.handleOpenStorageOrAuthSettings()
        expect(modal.isPublicAuthOpen()).toBe(true)

        modal.setIsConfirmingDiscard(true)
        await flows.handleConfirmDiscardPendingChanges()
        expect(discardPendingChanges).toHaveBeenCalledTimes(1)
        expect(modal.isConfirmingDiscard()).toBe(false)

        const menuAction1 = vi.fn()
        modal.setPendingWorkspaceMenuAction(() => menuAction1)
        await flows.handleDiscardAndContinueWorkspaceMenu()
        expect(discardPendingChanges).toHaveBeenCalledTimes(2)
        expect(modal.pendingWorkspaceMenuAction()).toBeNull()
        expect(menuAction1).toHaveBeenCalledTimes(1)

        const menuAction2 = vi.fn()
        modal.setPendingWorkspaceMenuAction(() => menuAction2)
        await flows.handleSyncAndContinueWorkspaceMenu()
        expect(pushPendingChanges).toHaveBeenCalledTimes(1)
        expect(modal.pendingWorkspaceMenuAction()).toBeNull()
        expect(menuAction2).toHaveBeenCalledTimes(1)

        pushPendingChanges.mockResolvedValueOnce({ status: 'conflict' })
        const menuAction3 = vi.fn()
        modal.setPendingWorkspaceMenuAction(() => menuAction3)
        await flows.handleSyncAndContinueWorkspaceMenu()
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
  })
})
