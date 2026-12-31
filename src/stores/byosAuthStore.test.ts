import { createRoot, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  getDefaultByosConfig,
  getPendingRemoteConnectDraft,
  savePendingRemoteConnectDraft,
  saveReusableS3Credentials,
  type ByosConfig,
} from '../byos'
import { InMemorySnapshotStore } from '../storage/snapshotStore'
import { InMemoryImageStore } from '../storage/imageStore'
import type { WorkspaceMeta } from '../types'
import { createByosAuthStore } from './byosAuthStore'

function installMockWebStorages() {
  const local = new Map<string, string>()
  const session = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => {
      local.set(k, v)
    },
    removeItem: (k: string) => {
      local.delete(k)
    },
    clear: () => {
      local.clear()
    },
  })
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => session.get(k) ?? null,
    setItem: (k: string, v: string) => {
      session.set(k, v)
    },
    removeItem: (k: string) => {
      session.delete(k)
    },
    clear: () => {
      session.clear()
    },
  })
  vi.stubGlobal('window', {
    location: {
      origin: 'https://app.example.com',
      pathname: '/',
      href: 'https://app.example.com/',
      search: '',
      assign: vi.fn(),
    },
    history: {
      replaceState: vi.fn(),
    },
  })
}

function createS3Config(): ByosConfig {
  return {
    ...getDefaultByosConfig(),
    mode: 'remote',
    provider: 's3',
    s3Endpoint: 'https://s3.example.com',
    s3Region: 'auto',
    s3Bucket: 'bucket',
    s3AccessKeyId: 'AKIA',
    s3SecretAccessKey: 'SECRET',
  }
}

describe('byosAuthStore remote workspace connect by ID', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    installMockWebStorages()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('既存リモートデータが存在する場合はリモート側 workspace メタデータを優先採用してスナップショット保存後に指定 ID で本登録する', async () => {
    const s3Config = createS3Config()
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const createdWorkspaces: Array<{
      id?: string
      name: string
      icon?: string
      showNoteDate?: boolean
      noteDateFormat?: string
      focusNoteDateFormat?: string
      readOnlySortBy?: string
    }> = []

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ ETag: '"etag-existing"' }),
        text: async () =>
          JSON.stringify({
            version: 3,
            workspace: {
              id: 'remote123',
              name: 'Remote Meta Name',
              icon: 'code',
              showNoteDate: true,
              noteDateFormat: 'YYYY/MM/DD',
              focusNoteDateFormat: 'YYYY/MM/DD HH:mm',
              readOnlySortBy: 'created_at_desc',
            },
            notes: [
              {
                id: 'n-existing',
                user_id: 'u1',
                content: 'Existing remote card',
                color: null,
                tags: [],
                is_pinned: false,
                next_note_ids: [],
                created_at: '2026-01-01T00:00:00.000Z',
                updated_at: '2026-01-01T00:00:00.000Z',
              },
            ],
            decks: [],
          }),
      }),
    )

    await createRoot(async (dispose) => {
      try {
        const workspaces = () => [] as WorkspaceMeta[]
        const activeId = () => 'wsguide'
        const config = () => getDefaultByosConfig()

        const store = createByosAuthStore({
          byosConfig: config,
          activeWorkspaceId: activeId,
          workspaces,
          onSaveWorkspaceByosConfig: (_id, next) => next,
          onCreateWorkspace: async (input) => {
            createdWorkspaces.push({
              id: input.id,
              name: input.name,
              icon: input.icon,
              showNoteDate: input.showNoteDate,
              noteDateFormat: input.noteDateFormat,
              focusNoteDateFormat: input.focusNoteDateFormat,
              readOnlySortBy: input.readOnlySortBy,
            })
            return {
              id: input.id ?? 'random123456',
              name: input.name,
              syncFilePath: `${input.id ?? 'random123456'}/notes.json`,
              updatedAt: '2026-01-01T00:00:00.000Z',
              byosConfig: input.byosConfig,
            }
          },
          snapshotStore,
          imageStore,
          onRequireSettings: () => {},
        })

        const result = await store.connectRemoteWorkspaceById({
          targetId: 'remote123',
          byosConfig: s3Config,
        })

        expect(result).toBe('connected')
        expect(createdWorkspaces).toEqual([
          {
            id: 'remote123',
            name: 'Remote Meta Name',
            icon: 'code',
            showNoteDate: true,
            noteDateFormat: 'YYYY/MM/DD',
            focusNoteDateFormat: 'YYYY/MM/DD HH:mm',
            readOnlySortBy: 'created_at_desc',
          },
        ])
        expect(store.pendingRemoteMigration()).toBeNull()
        const savedSnap = await snapshotStore.load(
          's3:https://s3.example.com:bucket:remote123/notes.json',
        )
        expect(savedSnap?.notes.map((n) => n.content)).toEqual([
          'Existing remote card',
        ])
      } finally {
        dispose()
      }
    })
  })

  it('既存リモートデータに workspace メタデータがない場合は Target Workspace ID を仮名として登録する', async () => {
    const s3Config = createS3Config()
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const createdWorkspaces: Array<{ id?: string; name: string }> = []

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        headers: new Headers({ ETag: '"etag-nometa"' }),
        text: async () =>
          JSON.stringify({
            version: 3,
            notes: [],
            decks: [],
          }),
      }),
    )

    await createRoot(async (dispose) => {
      try {
        const store = createByosAuthStore({
          byosConfig: () => getDefaultByosConfig(),
          activeWorkspaceId: () => 'wsguide',
          workspaces: () => [] as WorkspaceMeta[],
          onSaveWorkspaceByosConfig: (_id, next) => next,
          onCreateWorkspace: async (input) => {
            createdWorkspaces.push({ id: input.id, name: input.name })
            return {
              id: input.id ?? 'random123456',
              name: input.name,
              syncFilePath: `${input.id ?? 'random123456'}/notes.json`,
              updatedAt: '2026-01-01T00:00:00.000Z',
              byosConfig: input.byosConfig,
            }
          },
          snapshotStore,
          imageStore,
          onRequireSettings: () => {},
        })

        const result = await store.connectRemoteWorkspaceById({
          targetId: 'nometa123',
          byosConfig: s3Config,
        })

        expect(result).toBe('connected')
        expect(createdWorkspaces).toEqual([
          { id: 'nometa123', name: 'nometa123' },
        ])
      } finally {
        dispose()
      }
    })
  })

  it('リモートデータが存在しない場合はエラーを throw して中断し、ローカル Workspace を作成しない', async () => {
    const s3Config = createS3Config()
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const onCreateWorkspace = vi.fn()

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        headers: new Headers(),
        text: async () => '',
      }),
    )

    await createRoot(async (dispose) => {
      try {
        const store = createByosAuthStore({
          byosConfig: () => getDefaultByosConfig(),
          activeWorkspaceId: () => 'wsguide',
          workspaces: () => [] as WorkspaceMeta[],
          onSaveWorkspaceByosConfig: (_id, next) => next,
          onCreateWorkspace,
          snapshotStore,
          imageStore,
          onRequireSettings: () => {},
        })

        await expect(
          store.connectRemoteWorkspaceById({
            targetId: 'missing123',
            byosConfig: s3Config,
          }),
        ).rejects.toThrow(/missing123/)

        expect(onCreateWorkspace).not.toHaveBeenCalled()
        expect(store.pendingRemoteMigration()).toBeNull()
      } finally {
        dispose()
      }
    })
  })

  it('GitLab 未認証時は sessionStorage に仮接続状態を保存してリダイレクトを開始する', async () => {
    const gitlabConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 'gitlab',
      gitlabUrl: 'https://gitlab.example.com',
      projectId: 'group/repo',
      branch: 'main',
      clientId: 'cid-1',
    }
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const assignMock = vi.fn()
    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        href: 'https://app.example.com/',
        search: '',
        assign: assignMock,
      },
      history: {
        replaceState: vi.fn(),
      },
    })

    await createRoot(async (dispose) => {
      try {
        const workspaces = () => [] as WorkspaceMeta[]
        const activeId = () => 'wsguide'
        const config = () => getDefaultByosConfig()

        const store = createByosAuthStore({
          byosConfig: config,
          activeWorkspaceId: activeId,
          workspaces,
          onSaveWorkspaceByosConfig: (_id, next) => next,
          onCreateWorkspace: async () => {
            throw new Error('should not be called before OAuth')
          },
          snapshotStore,
          imageStore,
          onRequireSettings: () => {},
        })

        const result = await store.connectRemoteWorkspaceById({
          targetId: 'glremote1',
          byosConfig: gitlabConfig,
        })

        expect(result).toBe('redirecting')
        expect(assignMock).toHaveBeenCalledTimes(1)
        expect(getPendingRemoteConnectDraft()?.targetId).toBe('glremote1')
      } finally {
        dispose()
      }
    })
  })

  it('仮接続状態がある状態で onSettled の OAuth コールバックに失敗しても本登録されない', async () => {
    const gitlabConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 'gitlab',
      gitlabUrl: 'https://gitlab.example.com',
      projectId: 'group/repo',
      branch: 'main',
      clientId: 'cid-1',
    }
    savePendingRemoteConnectDraft({
      targetId: 'glremote1',
      byosConfig: gitlabConfig,
    })
    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        href: 'https://app.example.com/?error=access_denied',
        search: '?error=access_denied',
        assign: vi.fn(),
      },
      history: {
        replaceState: vi.fn(),
      },
    })

    const onCreateWorkspace = vi.fn()
    await createRoot(async (dispose) => {
      try {
        const workspaces = () => [] as WorkspaceMeta[]
        const activeId = () => 'wsguide'
        const config = () => getDefaultByosConfig()

        const store = createByosAuthStore({
          byosConfig: config,
          activeWorkspaceId: activeId,
          workspaces,
          onSaveWorkspaceByosConfig: (_id, next) => next,
          onCreateWorkspace,
          snapshotStore: new InMemorySnapshotStore(),
          imageStore: new InMemoryImageStore(),
          onRequireSettings: () => {},
        })

        // onSettled 内の非同期 OAuth コールバック処理完了を待機する
        await vi.waitFor(() => {
          expect(getPendingRemoteConnectDraft()).toBeNull()
          expect(store.authError()).not.toBeNull()
        })

        expect(onCreateWorkspace).not.toHaveBeenCalled()
      } finally {
        dispose()
      }
    })
  })

  it('Tauri 実行時は ID 指定 GitLab 接続がリダイレクトせず非同期に認証・存在確認・本登録まで完了する', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const gitlabConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 'gitlab',
      gitlabUrl: 'https://gitlab.example.com',
      projectId: 'group/repo',
      branch: 'main',
      clientId: 'cid-tauri',
    }
    const snapshotStore = new InMemorySnapshotStore()
    const imageStore = new InMemoryImageStore()
    const createdWorkspaces: Array<{ id?: string; name: string }> = []

    const invokeMock = vi.fn(
      async (cmd: string, args?: Record<string, unknown>) => {
        if (cmd === 'oauth_start_loopback_login') {
          const authUrl = new URL(String(args?.authorizeUrl))
          return {
            code: 'gl-code-tauri',
            state: authUrl.searchParams.get('state'),
          }
        }
        return undefined
      },
    )
    vi.stubGlobal('window', {
      location: {
        origin: 'http://tauri.localhost',
        pathname: '/',
        href: 'http://tauri.localhost/',
        search: '',
        assign: vi.fn(),
      },
      history: {
        replaceState: vi.fn(),
      },
      __TAURI_INTERNALS__: {
        invoke: invokeMock,
      },
    })

    const encodedContent = btoa(
      JSON.stringify({
        version: 3,
        notes: [
          {
            id: 'n-gl-tauri',
            user_id: 'u1',
            content: 'GitLab Tauri card',
            color: null,
            tags: [],
            is_pinned: false,
            next_note_ids: [],
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: '2026-01-01T00:00:00.000Z',
          },
        ],
        decks: [],
      }),
    )

    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              access_token: 'gl-access-tauri',
              refresh_token: 'gl-refresh-tauri',
              token_type: 'Bearer',
              expires_in: 3600,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        )
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              last_commit_id: 'commit-tauri-1',
              encoding: 'base64',
              content: encodedContent,
            }),
            { status: 200, headers: { 'Content-Type': 'application/json' } },
          ),
        ),
    )

    await createRoot(async (dispose) => {
      try {
        const store = createByosAuthStore({
          byosConfig: () => getDefaultByosConfig(),
          activeWorkspaceId: () => 'wsguide',
          workspaces: () => [] as WorkspaceMeta[],
          onSaveWorkspaceByosConfig: (_id, next) => next,
          onCreateWorkspace: async (input) => {
            createdWorkspaces.push({ id: input.id, name: input.name })
            return {
              id: input.id ?? 'random',
              name: input.name,
              syncFilePath: `${input.id ?? 'random'}/notes.json`,
              updatedAt: '2026-01-01T00:00:00.000Z',
              byosConfig: input.byosConfig,
            }
          },
          snapshotStore,
          imageStore,
          onRequireSettings: () => {},
        })

        const result = await store.connectRemoteWorkspaceById({
          targetId: 'gltauri1',
          byosConfig: gitlabConfig,
        })

        expect(result).toBe('connected')
        expect(createdWorkspaces).toEqual([
          { id: 'gltauri1', name: 'gltauri1' },
        ])
        expect(store.authToken()?.access_token).toBe('gl-access-tauri')
        expect(getPendingRemoteConnectDraft()).toBeNull()
      } finally {
        dispose()
      }
    })
  })

  it('Tauri 実行時の handleLogin 待機中に別 Workspace へ切り替えた場合、現在の認証状態を上書きしない', async () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const gitlabConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 'gitlab',
      gitlabUrl: 'https://gitlab.example.com',
      projectId: 'group/repo',
      branch: 'main',
      clientId: 'cid-switch',
    }
    let resolveLoopback!: (value: {
      code: string
      state: string | null
    }) => void
    const loopbackPromise = new Promise<{ code: string; state: string | null }>(
      (resolve) => {
        resolveLoopback = resolve
      },
    )
    let capturedState: string | null = null

    vi.stubGlobal('window', {
      location: {
        origin: 'http://tauri.localhost',
        pathname: '/',
        href: 'http://tauri.localhost/',
        search: '',
        assign: vi.fn(),
      },
      history: {
        replaceState: vi.fn(),
      },
      __TAURI_INTERNALS__: {
        invoke: vi.fn(async (cmd: string, args?: Record<string, unknown>) => {
          if (cmd === 'oauth_start_loopback_login') {
            const authUrl = new URL(String(args?.authorizeUrl))
            capturedState = authUrl.searchParams.get('state')
            return loopbackPromise
          }
          return undefined
        }),
      },
    })

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: 'gl-switched-token',
            refresh_token: 'gl-switched-refresh',
            token_type: 'Bearer',
            expires_in: 3600,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      ),
    )

    const onSessionChanged = vi.fn()
    let activeId = 'ws-gitlab'

    await createRoot(async (dispose) => {
      try {
        const store = createByosAuthStore({
          byosConfig: () => gitlabConfig,
          activeWorkspaceId: () => activeId,
          workspaces: () => [] as WorkspaceMeta[],
          onSaveWorkspaceByosConfig: (_id, next) => next,
          onCreateWorkspace: async () => {
            throw new Error('unexpected')
          },
          snapshotStore: new InMemorySnapshotStore(),
          imageStore: new InMemoryImageStore(),
          onRequireSettings: () => {},
          onSessionChanged,
        })

        store.handleLogin()
        await vi.waitFor(() => {
          expect(capturedState).not.toBeNull()
        })

        // OAuth 完了前に別 Workspace へ切り替え
        activeId = 'ws-other'
        resolveLoopback({ code: 'gl-code-switch', state: capturedState })
        await new Promise((r) => setTimeout(r, 20))

        expect(store.authToken()).toBeNull()
        expect(onSessionChanged).not.toHaveBeenCalled()
      } finally {
        dispose()
      }
    })
  })
})

function mountAuthStore(
  options: Omit<
    Parameters<typeof createByosAuthStore>[0],
    'snapshotStore' | 'imageStore' | 'onRequireSettings'
  >,
) {
  let store!: ReturnType<typeof createByosAuthStore>
  let dispose!: () => void
  createRoot((d) => {
    dispose = d
    store = createByosAuthStore({
      ...options,
      snapshotStore: new InMemorySnapshotStore(),
      imageStore: new InMemoryImageStore(),
      onRequireSettings: () => {},
    })
  })
  return { store, dispose }
}

describe('byosAuthStore Tauri S3 公開閲覧廃止・キー必須化', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    installMockWebStorages()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  it('Tauri ビルド時の handleLogout は S3 でキーをクリアしつつ mode を local に切り替える', () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const s3Config: ByosConfig = {
      ...createS3Config(),
      s3PublicUrl: 'https://pub.example.com',
    }
    const onSaveWorkspaceByosConfig = vi.fn(
      (_id: string, next: ByosConfig) => next,
    )
    const onSessionChanged = vi.fn()
    const { store, dispose } = mountAuthStore({
      byosConfig: () => s3Config,
      activeWorkspaceId: () => 'ws-s3',
      workspaces: () => [] as WorkspaceMeta[],
      onSaveWorkspaceByosConfig,
      onSessionChanged,
    })

    try {
      store.handleLogout()
      flush()

      expect(onSaveWorkspaceByosConfig).toHaveBeenCalledWith('ws-s3', {
        ...s3Config,
        mode: 'local',
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
      })
      expect(onSessionChanged).toHaveBeenCalledTimes(1)
    } finally {
      dispose()
    }
  })

  it('Tauri ビルド時の handleLogout は GitLab には影響しない', () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const gitlabConfig: ByosConfig = {
      ...getDefaultByosConfig(),
      mode: 'remote',
      provider: 'gitlab',
      gitlabUrl: 'https://gitlab.example.com',
      projectId: 'group/repo',
      branch: 'main',
      clientId: 'cid-1',
    }
    const onSaveWorkspaceByosConfig = vi.fn(
      (_id: string, next: ByosConfig) => next,
    )
    const { store, dispose } = mountAuthStore({
      byosConfig: () => gitlabConfig,
      activeWorkspaceId: () => 'ws-gl',
      workspaces: () => [] as WorkspaceMeta[],
      onSaveWorkspaceByosConfig,
    })

    try {
      store.handleLogout()
      flush()

      expect(onSaveWorkspaceByosConfig).not.toHaveBeenCalled()
    } finally {
      dispose()
    }
  })

  it('Web ビルド時の handleLogout は S3 で mode を remote のままキーだけクリアする', () => {
    const s3Config = createS3Config()
    const onSaveWorkspaceByosConfig = vi.fn(
      (_id: string, next: ByosConfig) => next,
    )
    const { store, dispose } = mountAuthStore({
      byosConfig: () => s3Config,
      activeWorkspaceId: () => 'ws-s3-web',
      workspaces: () => [] as WorkspaceMeta[],
      onSaveWorkspaceByosConfig,
    })

    try {
      store.handleLogout()
      flush()

      expect(onSaveWorkspaceByosConfig).toHaveBeenCalledWith('ws-s3-web', {
        ...s3Config,
        mode: 'remote',
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
      })
    } finally {
      dispose()
    }
  })

  it('Tauri ビルド時の handleSaveByosConfig は有効な S3 キーがない場合に保存をブロックする', () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const onSaveWorkspaceByosConfig = vi.fn(
      (_id: string, next: ByosConfig) => next,
    )
    const { store, dispose } = mountAuthStore({
      byosConfig: () => getDefaultByosConfig(),
      activeWorkspaceId: () => 'ws-s3',
      workspaces: () => [] as WorkspaceMeta[],
      onSaveWorkspaceByosConfig,
    })

    try {
      expect(() =>
        store.handleSaveByosConfig({
          ...createS3Config(),
          s3AccessKeyId: '',
          s3SecretAccessKey: '',
          s3PublicUrl: 'https://pub.example.com',
        }),
      ).toThrow('Access Key ID and Secret Access Key are required')
      expect(onSaveWorkspaceByosConfig).not.toHaveBeenCalled()
    } finally {
      dispose()
    }
  })

  it('Tauri ビルド時の handleSaveByosConfig は S3 保存時に s3PublicUrl を空文字へクリアする', () => {
    vi.stubEnv('VITE_TAURI', 'true')
    const onSaveWorkspaceByosConfig = vi.fn(
      (_id: string, next: ByosConfig) => next,
    )
    const { store, dispose } = mountAuthStore({
      byosConfig: () => getDefaultByosConfig(),
      activeWorkspaceId: () => 'ws-s3',
      workspaces: () => [] as WorkspaceMeta[],
      onSaveWorkspaceByosConfig,
    })

    try {
      store.handleSaveByosConfig({
        ...createS3Config(),
        s3PublicUrl: 'https://pub.example.com',
      })
      flush()

      expect(onSaveWorkspaceByosConfig).toHaveBeenCalledWith(
        'ws-s3',
        expect.objectContaining({
          mode: 'remote',
          provider: 's3',
          s3PublicUrl: '',
        }),
      )
    } finally {
      dispose()
    }
  })

  it('Tauri ビルド時の handleSaveByosConfig は再利用可能な保存済みキーがあれば空欄でも保存でき s3PublicUrl をクリアする', () => {
    vi.stubEnv('VITE_TAURI', 'true')
    saveReusableS3Credentials(createS3Config())
    const onSaveWorkspaceByosConfig = vi.fn(
      (_id: string, next: ByosConfig) => next,
    )
    const { store, dispose } = mountAuthStore({
      byosConfig: () => getDefaultByosConfig(),
      activeWorkspaceId: () => 'ws-s3',
      workspaces: () => [] as WorkspaceMeta[],
      onSaveWorkspaceByosConfig,
    })

    try {
      store.handleSaveByosConfig({
        ...createS3Config(),
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
        s3PublicUrl: 'https://pub.example.com',
      })
      flush()

      expect(onSaveWorkspaceByosConfig).toHaveBeenCalledWith(
        'ws-s3',
        expect.objectContaining({
          mode: 'remote',
          provider: 's3',
          s3PublicUrl: '',
        }),
      )
    } finally {
      dispose()
    }
  })

  it('handleLogout は非アクティブ Workspace を指定されたとき対象 Workspace の S3 キーのみをクリアし、アクティブ Workspace へ影響しない', () => {
    const activeS3Config: ByosConfig = {
      ...createS3Config(),
      s3Bucket: 'active-bucket',
    }
    const inactiveS3Config: ByosConfig = {
      ...createS3Config(),
      s3Bucket: 'inactive-bucket',
    }
    const onSaveWorkspaceByosConfig = vi.fn(
      (_id: string, next: ByosConfig) => next,
    )
    const onSessionChanged = vi.fn()
    const { store, dispose } = mountAuthStore({
      byosConfig: () => activeS3Config,
      activeWorkspaceId: () => 'ws-active',
      workspaces: () => [
        {
          id: 'ws-active',
          name: 'Active',
          syncFilePath: 'ws-active/notes.json',
          updatedAt: '2026-01-01T00:00:00.000Z',
          byosConfig: activeS3Config,
        },
        {
          id: 'ws-inactive',
          name: 'Inactive',
          syncFilePath: 'ws-inactive/notes.json',
          updatedAt: '2026-01-01T00:00:00.000Z',
          byosConfig: inactiveS3Config,
        },
      ],
      onSaveWorkspaceByosConfig,
      onSessionChanged,
    })

    try {
      store.handleLogout('ws-inactive')
      flush()

      expect(onSaveWorkspaceByosConfig).toHaveBeenCalledWith('ws-inactive', {
        ...inactiveS3Config,
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
      })
      expect(onSessionChanged).not.toHaveBeenCalled()
    } finally {
      dispose()
    }
  })
})
