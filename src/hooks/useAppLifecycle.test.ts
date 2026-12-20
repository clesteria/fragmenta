import { createRoot, createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ByosConfig } from '../byos'
import type { Locale } from '../domain/i18n'
import { collectOrphanedImages } from '../repositories'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import { useAppLifecycle } from './useAppLifecycle'

vi.mock('../repositories', () => ({
  collectOrphanedImages: vi.fn(() => Promise.resolve()),
}))

function createWorkspace(id: string, name: string): WorkspaceMeta {
  return {
    id,
    name,
    syncFilePath: `${id}.json`,
    updatedAt: '2026-01-01T00:00:00.000Z',
  }
}

describe('useAppLifecycle', () => {
  let mockDocument: { title: string }

  beforeEach(() => {
    mockDocument = { title: '' }
    vi.stubGlobal('document', mockDocument)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('publicEnvWarning がある場合にロケールに応じた持続通知を登録する', async () => {
    await createRoot(async (dispose) => {
      try {
        const [locale, setLocale] = createSignal<Locale>('ja')
        const pushPersistentNotification = vi.fn()

        useAppLifecycle({
          publicEnvWarning: {
            ja: '日本語の警告',
            en: 'English warning',
          },
          locale,
          pushPersistentNotification,
          isResolvingPermalink: () => false,
          shouldWaitForPublicMetaBeforeReveal: () => false,
          hasResolvedRemoteMeta: () => true,
          isCurrentRepositoryLoaded: () => true,
          isLoading: () => false,
          isSyncing: () => false,
          isLoadingWorkspaces: () => false,
          notesCount: () => 0,
          imageStore: {} as ImageStore,
          snapshotStore: {} as SnapshotStore,
          workspaces: () => [],
          activeWorkspace: () => undefined,
          activeWorkspaceId: () => 'default',
          byosConfig: () => ({ mode: 'local' }) as ByosConfig,
          appTitle: 'fragmenta',
        })

        await Promise.resolve()
        expect(pushPersistentNotification).toHaveBeenCalledWith({
          key: 'public-env-config-warning',
          variant: 'warning',
          message: '日本語の警告',
        })

        setLocale('en')
        await Promise.resolve()
        expect(pushPersistentNotification).toHaveBeenLastCalledWith({
          key: 'public-env-config-warning',
          variant: 'warning',
          message: 'English warning',
        })
      } finally {
        dispose()
      }
    })
  })

  it('起動ローディング判定・初回孤立画像 GC・document.title 同期を行う', async () => {
    await createRoot(async (dispose) => {
      try {
        const [isResolvingPermalink, setIsResolvingPermalink] =
          createSignal(true)
        const [isLoadingWorkspaces, setIsLoadingWorkspaces] = createSignal(true)
        const [isCurrentRepositoryLoaded, setIsCurrentRepositoryLoaded] =
          createSignal(false)
        const [activeWorkspace, setActiveWorkspace] = createSignal<
          WorkspaceMeta | undefined
        >(createWorkspace('ws-1', 'Work'))
        const [workspaces, setWorkspaces] = createSignal<WorkspaceMeta[]>([
          createWorkspace('ws-1', 'Work'),
        ])

        const { isStartupLoading } = useAppLifecycle({
          locale: () => 'en',
          pushPersistentNotification: vi.fn(),
          isResolvingPermalink,
          shouldWaitForPublicMetaBeforeReveal: () => false,
          hasResolvedRemoteMeta: () => true,
          isCurrentRepositoryLoaded,
          isLoading: () => false,
          isSyncing: () => false,
          isLoadingWorkspaces,
          notesCount: () => 0,
          imageStore: {} as ImageStore,
          snapshotStore: {} as SnapshotStore,
          workspaces,
          activeWorkspace,
          activeWorkspaceId: () => 'ws-1',
          byosConfig: () => ({ mode: 'local' }) as ByosConfig,
          appTitle: 'fragmenta',
        })

        await Promise.resolve()
        expect(isStartupLoading()).toBe(true)
        expect(collectOrphanedImages).not.toHaveBeenCalled()
        expect(mockDocument.title).toBe('Work | fragmenta')

        setIsResolvingPermalink(false)
        expect(isStartupLoading()).toBe(true)

        setIsLoadingWorkspaces(false)
        setIsCurrentRepositoryLoaded(true)
        await Promise.resolve()

        expect(isStartupLoading()).toBe(false)
        expect(collectOrphanedImages).toHaveBeenCalledTimes(1)

        // 後続のワークスペース変更では孤立画像 GC を再実行せず、タイトルのみ更新する
        setWorkspaces([createWorkspace('ws-2', '  ')])
        setActiveWorkspace(createWorkspace('ws-2', '  '))
        await Promise.resolve()
        expect(collectOrphanedImages).toHaveBeenCalledTimes(1)
        expect(mockDocument.title).toBe('fragmenta')
      } finally {
        dispose()
      }
    })
  })
})
