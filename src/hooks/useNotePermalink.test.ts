import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Note, WorkspaceMeta } from '../types'
import { useNotePermalink } from './useNotePermalink'

function createWorkspace(id: string): WorkspaceMeta {
  return {
    id,
    name: `WS ${id}`,
    syncFilePath: `${id}.json`,
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

function createNote(id: string): Note {
  return {
    id,
    user_id: 'user-1',
    next_note_ids: [],
    content: `Note ${id}`,
    color: null,
    is_pinned: false,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    tags: [],
  }
}

function stubBrowserWindow(initialUrl: string) {
  let currentUrl = new URL(initialUrl, 'https://example.test')
  const replaceState = vi.fn(
    (_data: unknown, _unused: string, url?: string) => {
      if (url) {
        currentUrl = new URL(url, currentUrl.origin)
      }
    },
  )
  const locationProxy = {
    get href() {
      return currentUrl.href
    },
    get search() {
      return currentUrl.search
    },
  }
  vi.stubGlobal('window', {
    location: locationProxy,
    history: { replaceState },
  })
  return { replaceState, getSearch: () => currentUrl.search }
}

describe('useNotePermalink', () => {
  beforeEach(() => {
    stubBrowserWindow('/')
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('パーマリンクパラメータから対象ノートへフォーカスし、URL クエリを除去する', async () => {
    const { replaceState, getSearch } = stubBrowserWindow(
      '/?ws=ws-2&note=note-2',
    )

    await createRoot(async (dispose) => {
      try {
        const [isLoadingWorkspaces] = createSignal(false)
        const [workspaceError] = createSignal<unknown>(null)
        const [workspaces] = createSignal([
          createWorkspace('ws-1'),
          createWorkspace('ws-2'),
        ])
        const [activeWorkspaceId, setActiveWorkspaceId] = createSignal('ws-1')
        const [isLoading, setIsLoading] = createSignal(true)
        const [isCurrentRepositoryLoaded, setIsCurrentRepositoryLoaded] =
          createSignal(false)
        const [notes, setNotes] = createSignal<Note[]>([])
        const onFocusNote = vi.fn()
        const showToast = vi.fn()

        const selectWorkspace = vi.fn((id: string) => {
          setActiveWorkspaceId(id)
        })

        const { pendingPermalink } = useNotePermalink({
          shareLinkEnabled: true,
          workspacesEnabled: true,
          canUseShareLink: () => true,
          allowWorkspacePermalinkParam: () => true,
          hasPendingChanges: () => false,
          isLoadingWorkspaces,
          workspaceError,
          workspaces,
          activeWorkspaceId,
          selectWorkspace,
          isLoading,
          isCurrentRepositoryLoaded,
          notes,
          onFocusNote,
          showToast,
        })

        expect(pendingPermalink()).toEqual({
          workspaceId: 'ws-2',
          noteId: 'note-2',
        })

        await Promise.resolve()
        // まず ws-2 への切り替えが走る
        expect(selectWorkspace).toHaveBeenCalledWith('ws-2')
        expect(onFocusNote).not.toHaveBeenCalled()

        // ws-2 のロード完了をシミュレート
        setNotes([createNote('note-2')])
        setIsLoading(false)
        setIsCurrentRepositoryLoaded(true)
        await Promise.resolve()

        expect(onFocusNote).toHaveBeenCalledWith('note-2')
        expect(pendingPermalink()).toBeNull()
        expect(replaceState).toHaveBeenCalledTimes(1)
        expect(getSearch()).toBe('')
        expect(showToast).not.toHaveBeenCalled()
      } finally {
        dispose()
      }
    })
  })

  it('存在しないワークスペースのパーマリンクでは警告トーストを出して終了する', async () => {
    const { getSearch } = stubBrowserWindow('/?ws=missing&note=note-1')

    await createRoot(async (dispose) => {
      try {
        const showToast = vi.fn()
        const onFocusNote = vi.fn()

        const { pendingPermalink } = useNotePermalink({
          shareLinkEnabled: true,
          workspacesEnabled: true,
          canUseShareLink: () => true,
          allowWorkspacePermalinkParam: () => true,
          hasPendingChanges: () => false,
          isLoadingWorkspaces: () => false,
          workspaceError: () => null,
          workspaces: () => [createWorkspace('ws-1')],
          activeWorkspaceId: () => 'ws-1',
          selectWorkspace: vi.fn(),
          isLoading: () => false,
          isCurrentRepositoryLoaded: () => true,
          notes: () => [createNote('note-1')],
          onFocusNote,
          showToast,
        })

        await Promise.resolve()
        expect(onFocusNote).not.toHaveBeenCalled()
        expect(showToast).toHaveBeenCalledWith(
          'Workspace for the specified share link was not found',
          'warning',
        )
        expect(pendingPermalink()).toBeNull()
        expect(getSearch()).toBe('')
      } finally {
        dispose()
      }
    })
  })

  it('存在しないカードのパーマリンクでは警告トーストを出して終了する', async () => {
    const { getSearch } = stubBrowserWindow('/?note=missing-note')

    await createRoot(async (dispose) => {
      try {
        const showToast = vi.fn()
        const onFocusNote = vi.fn()

        const { pendingPermalink } = useNotePermalink({
          shareLinkEnabled: true,
          workspacesEnabled: false,
          canUseShareLink: () => true,
          allowWorkspacePermalinkParam: () => false,
          hasPendingChanges: () => false,
          isLoadingWorkspaces: () => false,
          workspaceError: () => null,
          workspaces: () => [createWorkspace('ws-1')],
          activeWorkspaceId: () => 'ws-1',
          selectWorkspace: vi.fn(),
          isLoading: () => false,
          isCurrentRepositoryLoaded: () => true,
          notes: () => [createNote('note-1')],
          onFocusNote,
          showToast,
        })

        await Promise.resolve()
        expect(onFocusNote).not.toHaveBeenCalled()
        expect(showToast).toHaveBeenCalledWith(
          'Card for the specified share link was not found',
          'warning',
        )
        expect(pendingPermalink()).toBeNull()
        expect(getSearch()).toBe('')
      } finally {
        dispose()
      }
    })
  })

  it('handleShareNote がクリップボードへ URL をコピーし、失敗や無効状態を適切に扱う', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', {
      clipboard: { writeText },
    })

    await createRoot(async (dispose) => {
      try {
        const [canUseShareLink, setCanUseShareLink] = createSignal(true)
        const [hasPendingChanges, setHasPendingChanges] = createSignal(false)
        const showToast = vi.fn()

        const { handleShareNote } = useNotePermalink({
          shareLinkEnabled: true,
          workspacesEnabled: true,
          canUseShareLink,
          allowWorkspacePermalinkParam: () => true,
          hasPendingChanges,
          isLoadingWorkspaces: () => false,
          workspaceError: () => null,
          workspaces: () => [createWorkspace('ws-1')],
          activeWorkspaceId: () => 'ws-1',
          selectWorkspace: vi.fn(),
          isLoading: () => false,
          isCurrentRepositoryLoaded: () => true,
          notes: () => [],
          onFocusNote: vi.fn(),
          showToast,
        })

        await handleShareNote(createNote('note-99'))
        expect(writeText).toHaveBeenCalledTimes(1)
        expect(writeText.mock.calls[0][0]).toContain('ws=ws-1')
        expect(writeText.mock.calls[0][0]).toContain('note=note-99')
        expect(showToast).toHaveBeenCalledWith('Share link copied')

        // pending changes 中や共有無効時はコピーしない
        setHasPendingChanges(true)
        flush()
        await handleShareNote(createNote('note-99'))
        expect(writeText).toHaveBeenCalledTimes(1)

        setHasPendingChanges(false)
        setCanUseShareLink(false)
        flush()
        await handleShareNote(createNote('note-99'))
        expect(writeText).toHaveBeenCalledTimes(1)

        // クリップボード失敗時はエラートースト
        setCanUseShareLink(true)
        flush()
        writeText.mockRejectedValueOnce(new Error('denied'))
        await handleShareNote(createNote('note-99'))
        expect(showToast).toHaveBeenLastCalledWith(
          'Failed to copy share link',
          'error',
        )
      } finally {
        dispose()
      }
    })
  })
})
