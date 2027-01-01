import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getLocalDefaultByosConfig, type ByosConfig } from '../byos'
import { ByosNoteRepository } from '../repositories'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import { createNoteRepositoryMemo } from './noteRepositoryStore'
import { createWorkspacesStore } from './workspacesStore'

function createRemoteConfig(): ByosConfig {
  return {
    mode: 'remote',
    provider: 's3',
    gitlabUrl: 'https://gitlab.com',
    projectId: '',
    branch: 'main',
    clientId: '',
    s3PublicUrl: 'https://pub.example.com',
    s3Endpoint: '',
    s3Bucket: '',
    s3Region: 'auto',
    s3AccessKeyId: '',
    s3SecretAccessKey: '',
    s3ForcePathStyle: true,
  }
}

describe('createNoteRepositoryMemo', () => {
  it('activeWorkspace のメタ情報（name/icon 等）のみの変更では ByosNoteRepository を再生成しない', () => {
    let dispose!: () => void
    const initialWorkspace: WorkspaceMeta = {
      id: 'default',
      name: 'Workspace',
      icon: 'folder',
      syncFilePath: 'public/notes.json',
      updatedAt: '2026-12-01T00:00:00.000Z',
    }
    const { repoMemo, setWorkspaces, setActiveWorkspace } = createRoot((d) => {
      dispose = d
      const byosConfig = () => createRemoteConfig()
      const [workspaces, setWorkspaces] = createSignal<
        readonly WorkspaceMeta[]
      >([initialWorkspace])
      const [activeWorkspace, setActiveWorkspace] =
        createSignal<WorkspaceMeta>(initialWorkspace)

      const repoMemo = createNoteRepositoryMemo({
        byosConfig,
        workspaces,
        activeWorkspace,
        snapshotStore: new InMemorySnapshotStore(),
        imageStore: new InMemoryImageStore(),
        getValidToken: async () => null,
      })
      return { repoMemo, setWorkspaces, setActiveWorkspace }
    })
    try {
      const firstRepo = repoMemo()
      expect(firstRepo).toBeInstanceOf(ByosNoteRepository)

      // name, icon, showNoteDate だけ更新する
      const updatedWorkspace: WorkspaceMeta = {
        ...initialWorkspace,
        name: 'Updated Public Workspace',
        icon: 'globe',
        showNoteDate: true,
        updatedAt: '2026-12-02T00:00:00.000Z',
      }
      setWorkspaces([updatedWorkspace])
      setActiveWorkspace(updatedWorkspace)
      flush()

      const secondRepo = repoMemo()
      expect(secondRepo).toBe(firstRepo)

      // id が変わった場合は新しいインスタンスが生成される
      const relocatedWorkspace: WorkspaceMeta = {
        ...updatedWorkspace,
        id: 'ws-2',
        syncFilePath: 'ws-2/notes.json',
      }
      setWorkspaces([relocatedWorkspace])
      setActiveWorkspace(relocatedWorkspace)
      flush()

      const thirdRepo = repoMemo()
      expect(thirdRepo).not.toBe(firstRepo)
    } finally {
      dispose()
    }
  })

  describe('workspacesStore 連携時の参照安定化', () => {
    beforeEach(() => {
      const store = new Map<string, string>()
      vi.stubGlobal('localStorage', {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
          store.set(key, value)
        },
        removeItem: (key: string) => {
          store.delete(key)
        },
      })
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('同一接続先のまま accent / name 等の表示メタ情報のみを更新しても NoteRepository インスタンスを維持し、接続設定変更時は再生成する', async () => {
      const snapshotStore = new InMemorySnapshotStore()
      const imageStore = new InMemoryImageStore()
      let dispose!: () => void
      const { workspacesStore, repoMemo } = createRoot((d) => {
        dispose = d
        const workspacesStore = createWorkspacesStore({
          snapshotStore,
          imageStore,
          isRemoteWorkspaceAuthenticated: () => true,
        })
        const repoMemo = createNoteRepositoryMemo({
          byosConfig: workspacesStore.activeByosConfig,
          workspaces: workspacesStore.workspaces,
          activeWorkspace: workspacesStore.activeWorkspace,
          snapshotStore,
          imageStore,
          getValidToken: async () => 'token-1',
        })
        return { workspacesStore, repoMemo }
      })
      try {
        const remoteConfig: ByosConfig = {
          ...getLocalDefaultByosConfig(),
          mode: 'remote',
          provider: 'gitlab',
          gitlabUrl: 'https://gitlab.example.com',
          projectId: 'group/notes',
          branch: 'main',
          clientId: 'client-1',
        }
        const ws = await workspacesStore.createWorkspace({
          id: 'wsrepo1',
          name: 'Repo WS',
          byosConfig: remoteConfig,
        })
        flush()

        const firstRepo = repoMemo()
        expect(firstRepo).toBeInstanceOf(ByosNoteRepository)

        await workspacesStore.updateWorkspaceAccent(ws.id, 'blue')
        flush()
        expect(repoMemo()).toBe(firstRepo)

        await workspacesStore.updateWorkspace(ws.id, {
          id: ws.id,
          name: 'Repo WS Renamed',
          icon: 'code',
          accent: 'blue',
          showNoteDate: true,
        })
        flush()
        expect(repoMemo()).toBe(firstRepo)

        workspacesStore.applyRemoteWorkspaceMeta(ws.id, {
          id: ws.id,
          name: 'Repo WS Remote',
          accent: 'purple',
        })
        flush()
        expect(repoMemo()).toBe(firstRepo)

        workspacesStore.updateWorkspaceByosConfig(ws.id, {
          ...remoteConfig,
          projectId: 'group/other-notes',
        })
        flush()
        expect(repoMemo()).not.toBe(firstRepo)
      } finally {
        dispose()
      }
    })
  })
})
