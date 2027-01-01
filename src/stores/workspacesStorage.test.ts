import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocalDefaultByosConfig, type ByosConfig } from '../byos'
import type { WorkspaceMeta } from '../types'
import {
  ensurePublicWorkspaceInList,
  findPublicWorkspace,
  LOCAL_ACTIVE_WORKSPACE_KEY,
  LOCAL_WORKSPACES_KEY,
  readActiveWorkspaceId,
  readLocalWorkspaces,
  writeLocalWorkspaces,
} from './workspacesStorage'

function createRemoteConfig(projectId: string): ByosConfig {
  return {
    ...getLocalDefaultByosConfig(),
    mode: 'remote',
    provider: 'gitlab',
    gitlabUrl: 'https://gitlab.example.com',
    projectId,
  }
}

function createWorkspace(
  id: string,
  name: string,
  byosConfig: ByosConfig = getLocalDefaultByosConfig(),
): WorkspaceMeta {
  return {
    id,
    name,
    syncFilePath: `workspaces/${id}.json`,
    updatedAt: '2026-01-01T00:00:00.000Z',
    byosConfig,
  }
}

function installMockLocalStorage(options?: { throwOnSet?: boolean }) {
  const store = new Map<string, string>()
  const setItem = vi.fn((key: string, value: string) => {
    if (options?.throwOnSet) {
      throw new Error('QuotaExceededError')
    }
    store.set(key, value)
  })
  const getItem = vi.fn((key: string) => store.get(key) ?? null)
  const removeItem = vi.fn((key: string) => {
    store.delete(key)
  })
  vi.stubGlobal('localStorage', { getItem, setItem, removeItem })
  return { store, getItem, setItem, removeItem }
}

describe('workspacesStorage', () => {
  beforeEach(() => {
    installMockLocalStorage()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  describe('readLocalWorkspaces', () => {
    it('破損 JSON の場合はフォールバック一覧を返して再保存する', () => {
      const { store, setItem } = installMockLocalStorage()
      store.set(LOCAL_WORKSPACES_KEY, '{broken-json')

      const list = readLocalWorkspaces()

      expect(list.length).toBeGreaterThan(0)
      expect(setItem).toHaveBeenCalledWith(
        LOCAL_WORKSPACES_KEY,
        JSON.stringify(list),
      )
    })

    it('公開設定ありで破損 JSON の場合は公開ワークスペースへフォールバックする', () => {
      const { store } = installMockLocalStorage()
      store.set(LOCAL_WORKSPACES_KEY, '{broken-json')
      const pubConfig = createRemoteConfig('group/public')

      const list = readLocalWorkspaces(pubConfig, 'pub')

      expect(list).toHaveLength(1)
      expect(list[0].id).toBe('pub')
      expect(list[0].byosConfig?.projectId).toBe('group/public')
    })

    it('初期書き込み失敗時は onWriteError を呼び出す', () => {
      installMockLocalStorage({ throwOnSet: true })
      const onWriteError = vi.fn()

      const list = readLocalWorkspaces(null, 'default', onWriteError)

      expect(list.length).toBeGreaterThan(0)
      expect(onWriteError).toHaveBeenCalledTimes(1)
    })

    it('skipWrite=true の場合は書き込みを行わない', () => {
      const { setItem } = installMockLocalStorage()
      const onWriteError = vi.fn()

      const list = readLocalWorkspaces(null, 'default', onWriteError, true)

      expect(list.length).toBeGreaterThan(0)
      expect(setItem).not.toHaveBeenCalled()
      expect(onWriteError).not.toHaveBeenCalled()
    })
  })

  describe('writeLocalWorkspaces', () => {
    it('保存成功時は true、失敗時は false を返す', () => {
      const ws = [createWorkspace('ws1', 'WS1')]
      expect(writeLocalWorkspaces(ws)).toBe(true)

      installMockLocalStorage({ throwOnSet: true })
      expect(writeLocalWorkspaces(ws)).toBe(false)
    })
  })

  describe('ensurePublicWorkspaceInList / findPublicWorkspace', () => {
    it('公開ワークスペースが一覧にない場合は先頭へ補完する', () => {
      const pubConfig = createRemoteConfig('group/public')
      const existing = [createWorkspace('local1', 'Local')]

      const result = ensurePublicWorkspaceInList(existing, pubConfig, 'pub')

      expect(result).toHaveLength(2)
      expect(result[0].id).toBe('pub')
      expect(result[0].byosConfig?.projectId).toBe('group/public')
      expect(result[1].id).toBe('local1')
    })

    it('同一リモート接続先が既に含まれていれば重複補完しない', () => {
      const pubConfig = createRemoteConfig('group/public')
      const existing = [
        createWorkspace('custom-id', 'Public Remote', pubConfig),
      ]

      const result = ensurePublicWorkspaceInList(existing, pubConfig, 'pub')

      expect(result).toBe(existing)
      expect(findPublicWorkspace(result, pubConfig, 'pub').id).toBe('custom-id')
    })

    it('公開設定があり接続先一致がない場合は ID 一致で解決する', () => {
      const pubConfig = createRemoteConfig('group/public')
      const existing = [
        createWorkspace('other', 'Other'),
        createWorkspace('pub', 'By Id'),
      ]

      expect(findPublicWorkspace(existing, pubConfig, 'pub').id).toBe('pub')
    })
  })

  describe('readActiveWorkspaceId', () => {
    it('保存された ID が一覧に存在しない場合は先頭ワークスペースへフォールバックして保存する', () => {
      const { store, setItem } = installMockLocalStorage()
      store.set(LOCAL_ACTIVE_WORKSPACE_KEY, 'missing')
      const list = [
        createWorkspace('first', 'First'),
        createWorkspace('second', 'Second'),
      ]

      const activeId = readActiveWorkspaceId(LOCAL_ACTIVE_WORKSPACE_KEY, list)

      expect(activeId).toBe('first')
      expect(setItem).toHaveBeenCalledWith(LOCAL_ACTIVE_WORKSPACE_KEY, 'first')
    })

    it('skipWrite=true の場合はフォールバック ID を保存しない', () => {
      const { store, setItem } = installMockLocalStorage()
      store.set(LOCAL_ACTIVE_WORKSPACE_KEY, 'missing')
      const list = [createWorkspace('first', 'First')]

      const activeId = readActiveWorkspaceId(
        LOCAL_ACTIVE_WORKSPACE_KEY,
        list,
        undefined,
        true,
      )

      expect(activeId).toBe('first')
      expect(setItem).not.toHaveBeenCalled()
    })

    it('フォールバック書き込み失敗時は onWriteError を呼び出す', () => {
      installMockLocalStorage({ throwOnSet: true })
      const onWriteError = vi.fn()
      const list = [createWorkspace('first', 'First')]

      const activeId = readActiveWorkspaceId(
        LOCAL_ACTIVE_WORKSPACE_KEY,
        list,
        onWriteError,
      )

      expect(activeId).toBe('first')
      expect(onWriteError).toHaveBeenCalledTimes(1)
    })
  })
})
