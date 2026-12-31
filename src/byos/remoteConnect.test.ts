import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig } from './config'
import {
  checkRemoteWorkspaceById,
  clearPendingRemoteConnectDraft,
  getPendingRemoteConnectDraft,
  savePendingRemoteConnectDraft,
} from './remoteConnect'

function installMockSessionStorage() {
  const store = new Map<string, string>()
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
    clear: () => {
      store.clear()
    },
  })
}

describe('remoteConnect', () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    installMockSessionStorage()
  })

  it('savePendingRemoteConnectDraft / getPendingRemoteConnectDraft / clearPendingRemoteConnectDraft が sessionStorage を操作する', () => {
    expect(getPendingRemoteConnectDraft()).toBeNull()

    const draft = {
      targetId: 'remote123',
      byosConfig: {
        ...getDefaultByosConfig(),
        mode: 'remote' as const,
        provider: 'gitlab' as const,
        projectId: 'group/repo',
        clientId: 'cid-1',
      },
    }
    savePendingRemoteConnectDraft(draft)
    expect(getPendingRemoteConnectDraft()).toEqual(draft)

    // 空の targetId や欠損データは null を返す
    sessionStorage.setItem(
      'fragmenta_pending_remote_connect_v1',
      JSON.stringify({ targetId: '   ', byosConfig: draft.byosConfig }),
    )
    expect(getPendingRemoteConnectDraft()).toBeNull()

    clearPendingRemoteConnectDraft()
    expect(getPendingRemoteConnectDraft()).toBeNull()

    sessionStorage.setItem('fragmenta_pending_remote_connect_v1', '{broken')
    expect(getPendingRemoteConnectDraft()).toBeNull()
  })

  it('VITE_TAURI=true のときは sessionStorage の仮接続入力を保存・取得・削除しない', () => {
    vi.stubEnv('VITE_TAURI', 'true')
    try {
      const draft = {
        targetId: 'tauri-ws',
        byosConfig: {
          ...getDefaultByosConfig(),
          mode: 'remote' as const,
          provider: 'gitlab' as const,
          projectId: 'group/repo',
          clientId: 'cid-1',
        },
      }
      savePendingRemoteConnectDraft(draft)
      expect(
        sessionStorage.getItem('fragmenta_pending_remote_connect_v1'),
      ).toBeNull()

      sessionStorage.setItem(
        'fragmenta_pending_remote_connect_v1',
        JSON.stringify(draft),
      )
      expect(getPendingRemoteConnectDraft()).toBeNull()

      clearPendingRemoteConnectDraft()
      expect(
        sessionStorage.getItem('fragmenta_pending_remote_connect_v1'),
      ).not.toBeNull()
    } finally {
      vi.unstubAllEnvs()
    }
  })

  it('checkRemoteWorkspaceById は存在時にスキーマ検証済みデータを返し、未存在時は exists: false を返す', async () => {
    const config = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 's3' as const,
      s3Endpoint: 'https://s3.example.com',
      s3Region: 'auto',
      s3Bucket: 'bucket',
      s3AccessKeyId: 'AKIA',
      s3SecretAccessKey: 'SECRET',
    }

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ ETag: '"etag-1"' }),
        text: async () =>
          JSON.stringify({
            version: 3,
            notes: [
              {
                id: 'n-1',
                user_id: 'u1',
                content: 'Remote card',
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
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 404,
        headers: new Headers(),
        text: async () => '',
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        text: async () => 'not-valid-json',
      })

    vi.stubGlobal('fetch', fetchMock)

    const found = await checkRemoteWorkspaceById(config, 'remote123')
    expect(found.exists).toBe(true)
    if (found.exists) {
      expect(found.revision).toBe('"etag-1"')
      expect(found.data.notes.map((n) => n.content)).toEqual(['Remote card'])
    }

    const missing = await checkRemoteWorkspaceById(config, 'notfound99')
    expect(missing).toEqual({
      exists: false,
      revision: null,
    })

    await expect(
      checkRemoteWorkspaceById(config, 'broken123'),
    ).rejects.toThrow()
  })

  it('checkRemoteWorkspaceById は不正な image_id を含むリモートデータを拒否する', async () => {
    const config = {
      ...getDefaultByosConfig(),
      mode: 'remote' as const,
      provider: 's3' as const,
      s3Endpoint: 'https://s3.example.com',
      s3Region: 'auto',
      s3Bucket: 'bucket',
      s3AccessKeyId: 'AKIA',
      s3SecretAccessKey: 'SECRET',
    }

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers(),
        text: async () =>
          JSON.stringify({
            version: 3,
            notes: [
              {
                id: 'n-1',
                user_id: 'u1',
                content: 'Malicious card',
                color: null,
                tags: [],
                is_pinned: false,
                image_id: '../evil-image',
                next_note_ids: [],
                created_at: '2026-01-01T00:00:00.000Z',
                updated_at: '2026-01-01T00:00:00.000Z',
              },
            ],
            decks: [],
          }),
      }),
    )

    await expect(checkRemoteWorkspaceById(config, 'remote123')).rejects.toThrow(
      /Invalid image ID format/,
    )
  })

  it('savePendingRemoteConnectDraft は書き込み失敗時にローカライズ済みエラーを投げ、clearPendingRemoteConnectDraft は no-op にする', () => {
    const quotaError = () => {
      throw new Error('QuotaExceededError')
    }
    vi.stubGlobal('sessionStorage', {
      getItem: quotaError,
      setItem: quotaError,
      removeItem: quotaError,
    })

    const draft = {
      targetId: 'remote123',
      byosConfig: {
        ...getDefaultByosConfig(),
        mode: 'remote' as const,
        provider: 'gitlab' as const,
        projectId: 'group/repo',
        clientId: 'cid-1',
      },
    }

    expect(() => savePendingRemoteConnectDraft(draft)).toThrow(
      /Failed to save temporary connection settings|ブラウザストレージへの仮接続設定の保存に失敗/,
    )
    expect(() => clearPendingRemoteConnectDraft()).not.toThrow()
  })
})
