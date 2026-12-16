import { describe, expect, it } from 'vitest'
import type { Note, WorkspaceMeta } from '../types'
import {
  buildWorkspaceJsonExport,
  buildWorkspaceJsonGzExport,
  hydrateExportedNotes,
  parseExportedNotesJson,
  parseWorkspaceDataJson,
  serializeWorkspaceData,
  toExportedNotes,
  toWorkspaceRemoteMeta,
  type WorkspaceJsonExport,
} from './export'
import { decompressGzipToText } from './importData'

const makeNote = (
  id: string,
  options: {
    content?: string
    image_id?: string | null
    next_note_ids?: string[]
    tagNames?: string[]
  } = {},
): Note => ({
  id,
  user_id: 'u1',
  next_note_ids: options.next_note_ids ?? [],
  content: options.content ?? '本文テスト',
  color: 'default',
  is_pinned: false,
  ...(options.image_id ? { image_id: options.image_id } : {}),
  created_at: '2026-11-17T20:00:00Z',
  updated_at: '2026-11-17T21:00:00Z',
  tags: (options.tagNames ?? []).map((name, idx) => ({
    id: `t-${id}-${idx}`,
    user_id: 'u1',
    name,
  })),
})

const ws1: WorkspaceMeta = {
  id: 'default',
  name: 'デフォルト',
  icon: 'code',
  syncFilePath: 'data/default.json',
  updatedAt: '2026-11-17T20:00:00Z',
}

describe('export domain', () => {
  it('単一ワークスペースを Base64 画像付きの JSON へエクスポートできる（画像取得失敗時はスキップ）', async () => {
    const ws1WithByos: WorkspaceMeta = {
      ...ws1,
      byosConfig: {
        mode: 'remote',
        provider: 's3',
        gitlabUrl: 'https://gitlab.com',
        projectId: '',
        branch: 'main',
        clientId: '',
        s3Endpoint: 'https://s3.example.com',
        s3Region: 'auto',
        s3Bucket: 'secret-bucket',
        s3AccessKeyId: 'SECRET_KEY_ID',
        s3SecretAccessKey: 'SECRET_ACCESS_KEY',
        s3ForcePathStyle: true,
        s3PublicUrl: '',
      },
    }
    const n1 = makeNote('note-1', {
      content: '画像付きメモ',
      image_id: 'img-1',
      tagNames: ['設計', 'UI'],
      next_note_ids: ['note-2'],
    })
    const n2 = makeNote('note-2', {
      content: '欠損画像メモ',
      image_id: 'img-missing',
    })

    const rawJson = await buildWorkspaceJsonExport({
      workspace: ws1WithByos,
      notes: [n1, n2],
      tagConfigs: [{ name: '設計', is_pinned: true, sort_order: 0 }],
      getImageBlob: async (id) => {
        if (id === 'img-1') {
          return new Blob(['webp-binary'], { type: 'image/webp' })
        }
        throw new Error('not found')
      },
    })

    const parsed = JSON.parse(rawJson) as WorkspaceJsonExport
    expect(parsed.version).toBe(3)
    expect(parsed.workspace).toEqual(toWorkspaceRemoteMeta(ws1))
    expect('byosConfig' in parsed.workspace).toBe(false)
    expect('updatedAt' in parsed.workspace).toBe(false)
    expect('syncFilePath' in parsed.workspace).toBe(false)
    expect(parsed.notes).toHaveLength(2)
    expect(parsed.notes[0].tags).toEqual(['設計', 'UI'])
    expect(parsed.tag_configs).toEqual([
      { name: '設計', is_pinned: true, sort_order: 0 },
    ])
    expect(parsed.images['img-1']).toMatch(/^data:image\/webp;base64,/)
    expect(parsed.images['img-missing']).toBeUndefined()
  })

  it('単一ワークスペースを .json.gz へ圧縮エクスポートできる', async () => {
    const n1 = makeNote('note-1', { content: 'WS1', image_id: 'img-a' })

    const gzBlob = await buildWorkspaceJsonGzExport({
      workspace: {
        ...ws1,
        byosConfig: {
          mode: 'remote',
          provider: 's3',
          gitlabUrl: '',
          projectId: '',
          branch: 'main',
          clientId: '',
          s3Endpoint: 'https://s3.example.com',
          s3Region: 'us-east-1',
          s3Bucket: 'my-bucket',
          s3AccessKeyId: 'secret-key',
          s3SecretAccessKey: 'secret-value',
          s3ForcePathStyle: false,
          s3PublicUrl: '',
        },
      },
      notes: [n1],
      tagConfigs: [{ name: '優先', is_pinned: true, sort_order: 0 }],
      getImageBlob: async (imageId) =>
        imageId === 'img-a'
          ? new Blob(['binary-a'], { type: 'image/webp' })
          : null,
    })

    const decompressed = await decompressGzipToText(await gzBlob.arrayBuffer())
    const parsed = JSON.parse(decompressed) as WorkspaceJsonExport
    expect(parsed.version).toBe(3)
    expect(parsed.workspace).toEqual({
      id: 'default',
      name: 'デフォルト',
      icon: 'code',
    })
    expect(
      (parsed.workspace as unknown as Record<string, unknown>).byosConfig,
    ).toBeUndefined()
    expect(
      (parsed.workspace as unknown as Record<string, unknown>).updatedAt,
    ).toBeUndefined()
    expect(
      (parsed.workspace as unknown as Record<string, unknown>).syncFilePath,
    ).toBeUndefined()
    expect(parsed.notes).toHaveLength(1)
    expect(parsed.notes[0].id).toBe('note-1')
    expect(parsed.tag_configs).toEqual([
      { name: '優先', is_pinned: true, sort_order: 0 },
    ])
    expect(parsed.images['img-a']).toMatch(/^data:image\/webp;base64,/)
  })

  it('非正規化 JSON から Note[] と Tag[] を復元できる', () => {
    const n1 = makeNote('n1', {
      content: 'A',
      tagNames: ['設計', 'UI'],
      next_note_ids: ['n2'],
    })
    const n2 = makeNote('n2', { content: 'B', tagNames: ['UI'] })
    const json = JSON.stringify(toExportedNotes([n1, n2]))

    const parsed = parseExportedNotesJson(json)
    const hydrated = hydrateExportedNotes(parsed)

    expect(hydrated.notes).toHaveLength(2)
    expect(hydrated.tags.map((t) => t.name)).toEqual(['設計', 'UI'])
    expect(hydrated.notes[0].next_note_ids).toEqual(['n2'])
    expect(hydrated.notes[0].tags[1].id).toBe(hydrated.notes[1].tags[0].id)
  })

  it('decks を含む JSON / ZIP を出力でき、未記載時は省略・フォールバックする', async () => {
    const n1 = makeNote('n1', { content: 'A' })
    const deck = {
      id: 'd-1',
      name: '設計',
      conditions: {
        includedTagNames: ['設計'],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
      },
    }

    const withDecks = await buildWorkspaceJsonExport({
      workspace: ws1,
      notes: [n1],
      tagConfigs: [],
      decks: [deck],
      getImageBlob: async () => null,
    })
    const parsedWith = JSON.parse(withDecks) as { decks?: unknown[] }
    expect(parsedWith.decks).toEqual([deck])

    const withoutDecks = await buildWorkspaceJsonExport({
      workspace: ws1,
      notes: [n1],
      tagConfigs: [],
      getImageBlob: async () => null,
    })
    const parsedWithout = JSON.parse(withoutDecks) as { decks?: unknown[] }
    expect(parsedWithout.decks).toBeUndefined()
  })

  it('serializeWorkspaceData と parseWorkspaceDataJson は version 3 とワークスペースメタ情報を往復できる', () => {
    const remoteMeta = toWorkspaceRemoteMeta({
      id: 'ws-remote-1',
      name: 'Remote Workspace',
      syncFilePath: 'ws-remote-1/notes.json',
      updatedAt: '2026-12-01T00:00:00.000Z',
      icon: 'code',
      showNoteDate: true,
      noteDateFormat: '%Y-%m-%d',
      focusNoteDateFormat: '%Y-%m-%d %H:%M:%S',
      readOnlySortBy: 'updated_at_desc',
    })
    const serialized = serializeWorkspaceData([], [], [], remoteMeta)
    const parsed = parseWorkspaceDataJson(serialized)

    expect(parsed.version).toBe(3)
    expect(parsed.workspace).toEqual(remoteMeta)
  })
})
