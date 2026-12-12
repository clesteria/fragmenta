import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import type { Note, WorkspaceMeta } from '../types'
import {
  buildWorkspaceJsonExport,
  createRepositoryZipBlob,
  toExportedNotes,
} from './export'
import {
  MAX_IMPORT_ZIP_COMPRESSED_BYTES,
  MAX_IMPORT_ZIP_ENTRIES,
  MAX_IMPORT_ZIP_UNCOMPRESSED_BYTES,
  dataUriToBlob,
  parseImportedRepositoryZip,
  parseImportedWorkspaceJson,
} from './importData'

const makeNote = (
  id: string,
  options: {
    content?: string
    image_id?: string | null
    tagNames?: string[]
  } = {},
): Note => ({
  id,
  user_id: 'u1',
  next_note_ids: [],
  content: options.content ?? '本文',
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
  icon: 'lightbulb',
  syncFilePath: 'data/default.json',
  updatedAt: '2026-11-17T20:00:00Z',
}

describe('importData domain', () => {
  it('エクスポートした単一ワークスペース JSON と Base64 画像を復元できる（画像欠損時は image_id を安全に除外）', async () => {
    const n1 = makeNote('n1', {
      content: '画像あり',
      image_id: 'img-1',
      tagNames: ['設計'],
    })
    const n2 = makeNote('n2', {
      content: '画像欠損',
      image_id: 'img-missing',
    })

    const rawJson = await buildWorkspaceJsonExport({
      workspace: ws1,
      notes: [n1, n2],
      tagConfigs: [{ name: '設計', is_pinned: true, sort_order: 0 }],
      getImageBlob: async (id) =>
        id === 'img-1' ? new Blob(['webp-data'], { type: 'image/webp' }) : null,
    })

    const imported = parseImportedWorkspaceJson(rawJson)
    expect(imported.kind).toBe('workspace')
    if (imported.kind !== 'workspace') return

    expect(imported.workspace.meta.id).toBe('default')
    expect(imported.workspace.meta.icon).toBe('lightbulb')
    expect(imported.workspace.notes).toHaveLength(2)
    expect(imported.workspace.notes[0].image_id).toBe('img-1')
    expect(imported.workspace.notes[1].image_id).toBeUndefined()
    expect(imported.workspace.images).toHaveLength(1)
    expect(await imported.workspace.images[0].blob.text()).toBe('webp-data')
    expect(imported.workspace.tagConfigs).toEqual([
      { name: '設計', is_pinned: true, sort_order: 0 },
    ])
  })

  it('エクスポートしたリポジトリ構成 ZIP とバイナリ画像を復元できる', async () => {
    const n1 = makeNote('n1', { content: 'WS1', image_id: 'img-a' })
    const zipBlob = await createRepositoryZipBlob({
      workspaces: [ws1],
      loadWorkspaceData: async () => ({
        notes: toExportedNotes([n1]),
        tagConfigs: [{ name: '重要', is_pinned: true, sort_order: 0 }],
      }),
      loadImageBlob: async () =>
        new Blob(['binary-webp'], { type: 'image/webp' }),
    })

    const imported = await parseImportedRepositoryZip(
      await zipBlob.arrayBuffer(),
    )
    expect(imported.kind).toBe('repository')
    if (imported.kind !== 'repository') return

    expect(imported.workspaces).toHaveLength(1)
    expect(imported.workspaces[0].meta.id).toBe('default')
    expect(imported.workspaces[0].notes[0].image_id).toBe('img-a')
    expect(imported.workspaces[0].images).toHaveLength(1)
    expect(await imported.workspaces[0].images[0].blob.text()).toBe(
      'binary-webp',
    )
  })

  it('不正な JSON や workspaces.json 欠落 ZIP を拒否する', async () => {
    expect(() => parseImportedWorkspaceJson('not-json')).toThrow()
    expect(() => parseImportedWorkspaceJson('{}')).toThrow()

    const emptyZip = new JSZip()
    emptyZip.file('dummy.txt', 'hello')
    const buf = await emptyZip.generateAsync({ type: 'arraybuffer' })
    await expect(parseImportedRepositoryZip(buf)).rejects.toThrow()
  })

  it('decks を含むワークスペース JSON・ZIP のラウンドトリップと旧形式の互換読み込みができる', async () => {
    const sampleDeck = {
      id: 'd-1',
      name: '設計デッキ',
      sort_order: 0,
      conditions: {
        includedTagNames: ['設計'],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
      },
    }
    const n1 = makeNote('n1', { content: '設計メモ' })

    const rawJson = await buildWorkspaceJsonExport({
      workspace: ws1,
      notes: [n1],
      tagConfigs: [],
      decks: [sampleDeck],
      getImageBlob: async () => null,
    })
    const parsedJson = parseImportedWorkspaceJson(rawJson)
    expect(parsedJson.kind).toBe('workspace')
    if (parsedJson.kind === 'workspace') {
      expect(parsedJson.workspace.decks).toEqual([sampleDeck])
    }

    const zipBlob = await createRepositoryZipBlob({
      workspaces: [ws1],
      loadWorkspaceData: async () => ({
        notes: toExportedNotes([n1]),
        tagConfigs: [],
        decks: [sampleDeck],
      }),
      loadImageBlob: async () => null,
    })
    const parsedZip = await parseImportedRepositoryZip(
      await zipBlob.arrayBuffer(),
    )
    expect(parsedZip.kind).toBe('repository')
    if (parsedZip.kind === 'repository') {
      expect(parsedZip.workspaces[0].decks).toEqual([sampleDeck])
    }

    // decks が存在しない旧形式 JSON でも空配列としてフォールバックする
    const legacyJson = JSON.stringify({
      version: 2,
      workspace: ws1,
      notes: [],
      tag_configs: [],
      images: {},
    })
    const parsedLegacy = parseImportedWorkspaceJson(legacyJson)
    if (parsedLegacy.kind === 'workspace') {
      expect(parsedLegacy.workspace.decks).toEqual([])
    }
  })

  it('ZIP サイズ・展開後総バイト数・エントリ数の上限超過を拒否する', async () => {
    expect(MAX_IMPORT_ZIP_COMPRESSED_BYTES).toBe(100 * 1024 * 1024)
    expect(MAX_IMPORT_ZIP_UNCOMPRESSED_BYTES).toBe(500 * 1024 * 1024)
    expect(MAX_IMPORT_ZIP_ENTRIES).toBe(10_000)

    const n1 = makeNote('n1', { content: 'A'.repeat(200) })
    const zipBlob = await createRepositoryZipBlob({
      workspaces: [ws1],
      loadWorkspaceData: async () => ({
        notes: toExportedNotes([n1]),
        tagConfigs: [],
      }),
      loadImageBlob: async () => null,
    })
    const buf = await zipBlob.arrayBuffer()

    await expect(
      parseImportedRepositoryZip(buf, { maxCompressedBytes: 10 }),
    ).rejects.toThrow(/ZIP file size/)

    await expect(
      parseImportedRepositoryZip(buf, { maxEntries: 1 }),
    ).rejects.toThrow(/ZIP entry count/)

    await expect(
      parseImportedRepositoryZip(buf, { maxUncompressedBytes: 50 }),
    ).rejects.toThrow(/total uncompressed size limit/)
  })

  it('不正な meta.id・syncFilePath・imageId を Fail-Close で拒否し対象箇所を通知する', async () => {
    // 不正な meta.id
    for (const badId of ['..', 'con', 'ws/evil']) {
      const json = JSON.stringify({
        version: 2,
        workspace: { ...ws1, id: badId },
        notes: [],
        tag_configs: [],
        images: {},
      })
      expect(() => parseImportedWorkspaceJson(json)).toThrow(badId)
    }

    // 不正な syncFilePath
    for (const badPath of [
      '../secret.json',
      '/etc/passwd',
      'data\\evil.json',
      '',
    ]) {
      const json = JSON.stringify({
        version: 2,
        workspace: { ...ws1, syncFilePath: badPath },
        notes: [],
        tag_configs: [],
        images: {},
      })
      expect(() => parseImportedWorkspaceJson(json)).toThrow(/syncFilePath/)
    }

    // 不正な imageId（JSON images キー）
    const badImageKeyJson = JSON.stringify({
      version: 2,
      workspace: ws1,
      notes: [],
      tag_configs: [],
      images: {
        '../escape': 'data:image/png;base64,AAAA',
      },
    })
    expect(() => parseImportedWorkspaceJson(badImageKeyJson)).toThrow(
      /\.\.\/escape/,
    )

    // 不正な image_id（ZIP ノート参照）
    const badZip = new JSZip()
    badZip.file('workspaces.json', JSON.stringify({ workspaces: [ws1] }))
    badZip.file(
      ws1.syncFilePath,
      JSON.stringify({
        version: 2,
        notes: [
          {
            id: 'note-1',
            user_id: 'u1',
            next_note_ids: [],
            content: 'test',
            color: 'default',
            is_pinned: false,
            image_id: '../evil-img',
            created_at: '2026-11-17T20:00:00Z',
            updated_at: '2026-11-17T20:00:00Z',
            tags: [],
          },
        ],
        tag_configs: [],
      }),
    )
    const badZipBuf = await badZip.generateAsync({ type: 'arraybuffer' })
    await expect(parseImportedRepositoryZip(badZipBuf)).rejects.toThrow(
      /\.\.\/evil-img/,
    )
  })

  it('非許可 MIME タイプ（SVG / HTML 等）の Data URI を拒否する', () => {
    expect(() =>
      dataUriToBlob('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4='),
    ).toThrow(/image\/svg\+xml/)
    expect(() =>
      dataUriToBlob('data:text/html;base64,PHNjcmlwdD48L3NjcmlwdD4='),
    ).toThrow(/text\/html/)

    const badMimeJson = JSON.stringify({
      version: 2,
      workspace: ws1,
      notes: [],
      tag_configs: [],
      images: {
        'img-svg': 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      },
    })
    expect(() => parseImportedWorkspaceJson(badMimeJson)).toThrow(/img-svg/)
  })

  it('ワークスペースメタの表示・ソート設定を JSON エクスポート／インポートで保持し不正値を安全にフォールバックする', async () => {
    const customWs = {
      ...ws1,
      showNoteDate: true,
      noteDateFormat: '%Y-%m-%d',
      readOnlySortBy: 'created_at_desc' as const,
    }
    const json = await buildWorkspaceJsonExport({
      workspace: customWs,
      notes: [],
      tagConfigs: [],
      getImageBlob: async () => null,
    })
    const parsed = parseImportedWorkspaceJson(json)
    expect(parsed.kind).toBe('workspace')
    if (parsed.kind === 'workspace') {
      expect(parsed.workspace.meta.showNoteDate).toBe(true)
      expect(parsed.workspace.meta.noteDateFormat).toBe('%Y-%m-%d')
      expect(parsed.workspace.meta.readOnlySortBy).toBe('created_at_desc')
    }

    const brokenPrefsJson = JSON.stringify({
      version: 2,
      workspace: {
        ...ws1,
        showNoteDate: 'yes',
        noteDateFormat: '%Z',
        readOnlySortBy: 'invalid',
      },
      notes: [],
      tag_configs: [],
      images: {},
    })
    const parsedBroken = parseImportedWorkspaceJson(brokenPrefsJson)
    if (parsedBroken.kind === 'workspace') {
      expect(parsedBroken.workspace.meta.showNoteDate).toBeUndefined()
      expect(parsedBroken.workspace.meta.noteDateFormat).toBeUndefined()
      expect(parsedBroken.workspace.meta.readOnlySortBy).toBeUndefined()
    }
  })

  it('インポート時は不正色のフォールバックと存在しないリンク・タグの除去を行い、自己参照・循環参照・不正日付は拒否する', () => {
    const repairableJson = JSON.stringify({
      version: 2,
      workspace: ws1,
      notes: [
        {
          id: 'n1',
          user_id: 'u1',
          content: '補正対象',
          color: 'invalid-color',
          is_pinned: false,
          next_note_ids: ['n2', 'missing-note'],
          tags: ['有効タグ', '', 123, '有効タグ'],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T01:00:00Z',
        },
        {
          id: 'n2',
          user_id: 'u1',
          content: 'リンク先',
          color: 'blue',
          is_pinned: false,
          next_note_ids: [],
          tags: [],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T01:00:00Z',
        },
      ],
      tag_configs: [],
      images: {},
    })

    const parsed = parseImportedWorkspaceJson(repairableJson)
    expect(parsed.kind).toBe('workspace')
    if (parsed.kind === 'workspace') {
      expect(parsed.workspace.notes[0].color).toBe('default')
      expect(parsed.workspace.notes[0].next_note_ids).toEqual(['n2'])
      expect(parsed.workspace.notes[0].tags.map((t) => t.name)).toEqual([
        '有効タグ',
      ])
    }

    const cyclicJson = JSON.stringify({
      version: 2,
      workspace: ws1,
      notes: [
        {
          id: 'n1',
          user_id: 'u1',
          content: 'A',
          color: 'default',
          is_pinned: false,
          next_note_ids: ['n2'],
          tags: [],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T01:00:00Z',
        },
        {
          id: 'n2',
          user_id: 'u1',
          content: 'B',
          color: 'default',
          is_pinned: false,
          next_note_ids: ['n1'],
          tags: [],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T01:00:00Z',
        },
      ],
      tag_configs: [],
      images: {},
    })
    expect(() => parseImportedWorkspaceJson(cyclicJson)).toThrow(
      /self-reference or circular reference/,
    )

    const badDateJson = JSON.stringify({
      version: 2,
      workspace: ws1,
      notes: [
        {
          id: 'n1',
          user_id: 'u1',
          content: 'A',
          color: 'default',
          is_pinned: false,
          next_note_ids: [],
          tags: [],
          created_at: 'not-a-date',
          updated_at: '2026-12-01T01:00:00Z',
        },
      ],
      tag_configs: [],
      images: {},
    })
    expect(() => parseImportedWorkspaceJson(badDateJson)).toThrow(/created_at/)
  })
})
