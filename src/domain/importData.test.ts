import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import type { Note, WorkspaceMeta } from '../types'
import {
  buildWorkspaceJsonExport,
  createRepositoryZipBlob,
  toExportedNotes,
} from './export'
import {
  parseImportedRepositoryZip,
  parseImportedWorkspaceJson,
} from './importData'

const makeNote = (
  id: string,
  options: { content?: string; image_id?: string | null; tagNames?: string[] } = {},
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
        id === 'img-1'
          ? new Blob(['webp-data'], { type: 'image/webp' })
          : null,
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

    const imported = await parseImportedRepositoryZip(await zipBlob.arrayBuffer())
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
    const parsedZip = await parseImportedRepositoryZip(await zipBlob.arrayBuffer())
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
})
