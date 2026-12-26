import { createRoot, createSignal, flush } from 'solid-js'
import { describe, expect, it } from 'vitest'
import type { ByosConfig } from '../byos'
import { ByosNoteRepository } from '../repositories'
import { InMemoryImageStore } from '../storage/imageStore'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import type { WorkspaceMeta } from '../types'
import { createNoteRepositoryMemo } from './noteRepositoryStore'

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
      const [byosConfig] = createSignal<ByosConfig>(createRemoteConfig())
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
})
