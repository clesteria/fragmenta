import { describe, expect, it } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from '../byos'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import { collectPendingWorkspaceIds } from './useWorkspaces'

const remoteConfig: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 'gitlab',
  gitlabUrl: 'https://gitlab.com',
  projectId: 'user/repo',
  branch: 'main',
  clientId: 'client-1',
}

const localConfig: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'local',
}

const workspaces: WorkspaceMeta[] = [
  {
    id: 'default',
    name: 'デフォルト',
    syncFilePath: 'default/notes.json',
    updatedAt: '2026-01-01T00:00:00.000Z',
    byosConfig: remoteConfig,
  },
  {
    id: 'ws-2',
    name: '設計メモ',
    syncFilePath: 'ws-2/notes.json',
    updatedAt: '2026-01-01T00:00:00.000Z',
    byosConfig: remoteConfig,
  },
  {
    id: 'ws-local',
    name: 'ローカル',
    syncFilePath: 'ws-local/notes.json',
    updatedAt: '2026-01-01T00:00:00.000Z',
    byosConfig: localConfig,
  },
]

describe('collectPendingWorkspaceIds', () => {
  it('ワークスペース単位の remote 設定を参照して hasPendingChanges=true の ID を収集する', async () => {
    const store = new InMemorySnapshotStore()
    await store.save(
      'gitlab:https://gitlab.com:user/repo:main:default/notes.json',
      {
        notes: [],
        revision: 'rev-1',
        updatedAt: '2026-01-01T00:00:00.000Z',
        hasPendingChanges: false,
      },
    )
    await store.save(
      'gitlab:https://gitlab.com:user/repo:main:ws-2/notes.json',
      {
        notes: [],
        revision: 'rev-1',
        updatedAt: '2026-01-01T00:00:00.000Z',
        hasPendingChanges: true,
      },
    )

    const pending = await collectPendingWorkspaceIds(workspaces, store)
    expect(pending).toEqual(['ws-2'])
  })

  it('全ワークスペースがローカルモード時は空配列を返す', async () => {
    const store = new InMemorySnapshotStore()
    const localOnly = workspaces.map((ws) => ({
      ...ws,
      byosConfig: localConfig,
    }))
    const pending = await collectPendingWorkspaceIds(localOnly, store)
    expect(pending).toEqual([])
  })
})
