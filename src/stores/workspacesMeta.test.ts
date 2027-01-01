import { describe, expect, it } from 'vitest'
import {
  getByosSnapshotKey,
  getLocalDefaultByosConfig,
  getWorkspaceSyncFilePath,
  type ByosConfig,
} from '../byos'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import {
  buildCreatedWorkspaceMeta,
  buildUpdatedWorkspaceMeta,
  collectPendingWorkspaceIds,
  hasWorkspaceRemoteMetaChanged,
  mergeRemoteWorkspaceMeta,
  shouldMarkWorkspaceRemoteMetaPending,
} from './workspacesMeta'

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
  overrides?: Partial<WorkspaceMeta>,
): WorkspaceMeta {
  return {
    id,
    name,
    syncFilePath: `workspaces/${id}.json`,
    updatedAt: '2026-01-01T00:00:00.000Z',
    byosConfig: getLocalDefaultByosConfig(),
    ...overrides,
  }
}

describe('workspacesMeta', () => {
  describe('hasWorkspaceRemoteMetaChanged', () => {
    it('同期対象フィールドに差分がない場合は false、ある場合は true を返す', () => {
      const base = createWorkspace('ws1', 'WS1')
      expect(hasWorkspaceRemoteMetaChanged(base, { ...base })).toBe(false)
      expect(
        hasWorkspaceRemoteMetaChanged(base, { ...base, name: 'Renamed' }),
      ).toBe(true)
      expect(
        hasWorkspaceRemoteMetaChanged(base, { ...base, accent: 'blue' }),
      ).toBe(true)
      expect(
        hasWorkspaceRemoteMetaChanged(base, { ...base, showNoteDate: true }),
      ).toBe(true)
    })
  })

  describe('shouldMarkWorkspaceRemoteMetaPending', () => {
    it('ローカル⇄リモート切り替えや別接続先変更では false を返す', () => {
      const localWs = createWorkspace('ws1', 'WS1')
      const remoteA = createWorkspace('ws1', 'WS1', {
        byosConfig: createRemoteConfig('group/a'),
      })
      const remoteB = createWorkspace('ws1', 'WS1 Renamed', {
        byosConfig: createRemoteConfig('group/b'),
      })

      expect(shouldMarkWorkspaceRemoteMetaPending(localWs, remoteA)).toBe(false)
      expect(shouldMarkWorkspaceRemoteMetaPending(remoteA, localWs)).toBe(false)
      expect(shouldMarkWorkspaceRemoteMetaPending(remoteA, remoteB)).toBe(false)
    })

    it('同一リモート接続先を保持したままメタ情報が変わった場合は true を返す', () => {
      const prev = createWorkspace('ws1', 'WS1', {
        byosConfig: createRemoteConfig('group/a'),
      })
      const next = createWorkspace('ws1', 'WS1 Renamed', {
        byosConfig: createRemoteConfig('group/a'),
      })

      expect(shouldMarkWorkspaceRemoteMetaPending(prev, next)).toBe(true)
    })
  })

  describe('collectPendingWorkspaceIds', () => {
    it('未同期変更のあるリモートワークスペース ID のみ返す', async () => {
      const snapshotStore = new InMemorySnapshotStore()
      const localWs = createWorkspace('local', 'Local')
      const cleanRemote = createWorkspace('clean', 'Clean', {
        byosConfig: createRemoteConfig('group/clean'),
      })
      const dirtyRemote = createWorkspace('dirty', 'Dirty', {
        byosConfig: createRemoteConfig('group/dirty'),
      })

      await snapshotStore.save(
        getByosSnapshotKey(
          cleanRemote.byosConfig!,
          getWorkspaceSyncFilePath(cleanRemote),
        ),
        {
          notes: [],
          revision: 'r1',
          hasPendingChanges: false,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      )
      await snapshotStore.save(
        getByosSnapshotKey(
          dirtyRemote.byosConfig!,
          getWorkspaceSyncFilePath(dirtyRemote),
        ),
        {
          notes: [],
          revision: 'r1',
          hasPendingChanges: true,
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      )

      const pending = await collectPendingWorkspaceIds(
        [localWs, cleanRemote, dirtyRemote],
        snapshotStore,
      )
      expect(pending).toEqual(['dirty'])
    })
  })

  describe('buildCreatedWorkspaceMeta / buildUpdatedWorkspaceMeta', () => {
    it('ID 重複時のエラー文言が作成時と更新時で仕様通り異なる', () => {
      const existing = [
        createWorkspace('alpha', 'Alpha'),
        createWorkspace('beta', 'Beta'),
      ]

      expect(() =>
        buildCreatedWorkspaceMeta({ id: 'alpha', name: 'New WS' }, existing),
      ).toThrowError(
        /already uses this ID|すでに Workspace「Alpha」で使用されています/,
      )

      expect(() =>
        buildUpdatedWorkspaceMeta(
          existing[1],
          { id: 'alpha', name: 'Beta' },
          existing,
        ),
      ).toThrowError(/already exists|すでに存在します|使用されています/)

      let createError = ''
      let updateError = ''
      try {
        buildCreatedWorkspaceMeta({ id: 'alpha', name: 'New WS' }, existing)
      } catch (err) {
        createError = err instanceof Error ? err.message : String(err)
      }
      try {
        buildUpdatedWorkspaceMeta(
          existing[1],
          { id: 'alpha', name: 'Beta' },
          existing,
        )
      } catch (err) {
        updateError = err instanceof Error ? err.message : String(err)
      }
      expect(createError).not.toBe(updateError)
    })
  })

  describe('mergeRemoteWorkspaceMeta', () => {
    it('反映すべき差分がない場合は null を返す', () => {
      const target = createWorkspace('ws1', 'WS1', {
        remoteMetaSynced: true,
        accent: 'blue',
        showNoteDate: true,
      })

      const merged = mergeRemoteWorkspaceMeta(target, {
        id: 'ws1',
        name: 'WS1',
        accent: 'blue',
        showNoteDate: true,
      })
      expect(merged).toBeNull()
    })

    it('デフォルト値または未指定の任意フィールドを削除する', () => {
      const target = createWorkspace('ws1', 'WS1', {
        remoteMetaSynced: true,
        icon: 'folder',
        accent: 'blue',
        showNoteDate: true,
        noteDateFormat: 'yyyy-MM-dd',
        focusNoteDateFormat: 'yyyy/MM/dd',
        readOnlySortBy: 'updated_at_desc',
      })

      const merged = mergeRemoteWorkspaceMeta(target, {
        id: 'ws1',
        name: 'WS1 Updated',
        icon: 'sticky-note',
      })

      expect(merged).not.toBeNull()
      expect(merged?.name).toBe('WS1 Updated')
      expect('icon' in merged!).toBe(false)
      expect('accent' in merged!).toBe(false)
      expect('showNoteDate' in merged!).toBe(false)
      expect('noteDateFormat' in merged!).toBe(false)
      expect('focusNoteDateFormat' in merged!).toBe(false)
      expect('readOnlySortBy' in merged!).toBe(false)
    })
  })
})
