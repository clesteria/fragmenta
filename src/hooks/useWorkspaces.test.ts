import { describe, expect, it } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from '../byos'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import { collectPendingWorkspaceIds } from './useWorkspaces'

const workspaces: WorkspaceMeta[] = [
  {
    id: 'default',
    name: 'デフォルト',
    syncFilePath: 'data/default.json',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'ws-2',
    name: '設計メモ',
    syncFilePath: 'data/ws-2.json',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
]

const byosConfig: ByosConfig = {
  ...getDefaultByosConfig(),
  mode: 'remote',
  provider: 'gitlab',
  gitlabUrl: 'https://gitlab.com',
  projectId: 'user/repo',
  branch: 'main',
  filePath: 'notes.json',
  clientId: 'client-1',
}

describe('collectPendingWorkspaceIds', () => {
  it('remote モード時に hasPendingChanges=true のワークスペース ID を横断収集する', async () => {
    const store = new InMemorySnapshotStore()
    await store.save(
      'gitlab:https://gitlab.com:user/repo:main:data/default.json',
      {
        notes: [],
        revision: 'rev-1',
        updatedAt: '2026-01-01T00:00:00.000Z',
        hasPendingChanges: false,
      },
    )
    await store.save(
      'gitlab:https://gitlab.com:user/repo:main:data/ws-2.json',
      {
        notes: [],
        revision: 'rev-1',
        updatedAt: '2026-01-01T00:00:00.000Z',
        hasPendingChanges: true,
      },
    )

    const pending = await collectPendingWorkspaceIds(
      workspaces,
      byosConfig,
      store,
    )
    expect(pending).toEqual(['ws-2'])
  })

  it('ローカルモード時は空配列を返す', async () => {
    const store = new InMemorySnapshotStore()
    const pending = await collectPendingWorkspaceIds(
      workspaces,
      { ...byosConfig, mode: 'local' },
      store,
    )
    expect(pending).toEqual([])
  })
})
