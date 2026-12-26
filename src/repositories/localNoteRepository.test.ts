import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LOCALE_STORAGE_KEY, validateNoteContent } from '../domain'
import { InMemoryImageStore } from '../storage/imageStore'
import {
  InMemorySnapshotStore,
  getLocalSnapshotKey,
} from '../storage/snapshotStore'
import {
  INITIAL_WORKSPACE_ID,
  getInitialSeedData,
  getInitialWorkspaces,
} from './initialData'
import { LocalNoteRepository } from './localNoteRepository'
import { getAllDemoSeedBundles, getDemoWorkspaces } from './demoData'

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key)
    },
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
  }
}

describe('LocalNoteRepository', () => {
  let snapshotStore: InMemorySnapshotStore

  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage())
    vi.stubEnv('VITE_IS_DEMO', '')
    snapshotStore = new InMemorySnapshotStore()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
  })

  function createRepo(
    workspaceId: string = INITIAL_WORKSPACE_ID,
    imageStore: InMemoryImageStore = new InMemoryImageStore(),
    getProtectedImageIds?: () => Promise<ReadonlySet<string>>,
  ) {
    return new LocalNoteRepository(workspaceId, imageStore, {
      snapshotStore,
      getProtectedImageIds,
    })
  }

  it('中間付箋 B を削除したとき、A.next_note_ids に B の子リンクをマージして繋ぎ直す', async () => {
    const repo = createRepo()
    const c = await repo.createNote({ content: 'note C' })
    const d = await repo.createNote({ content: 'note D' })
    const b = await repo.createNote({
      content: 'note B',
      next_note_ids: [c.id, d.id],
    })
    const a = await repo.createNote({
      content: 'note A',
      next_note_ids: [b.id],
    })

    await repo.deleteNote(b.id)

    const all = await repo.getAllNotes()
    const updatedA = all.find((n) => n.id === a.id)
    expect(updatedA?.next_note_ids).toEqual([c.id, d.id])
    expect(all.find((n) => n.id === b.id)).toBeUndefined()
  })

  it('末尾付箋を削除したとき、先行付箋の next_note_ids から除外する', async () => {
    const repo = createRepo()
    const b = await repo.createNote({ content: 'note B' })
    const a = await repo.createNote({
      content: 'note A',
      next_note_ids: [b.id],
    })

    await repo.deleteNote(b.id)

    const all = await repo.getAllNotes()
    const updatedA = all.find((n) => n.id === a.id)
    expect(updatedA?.next_note_ids).toEqual([])
  })

  it('循環参照となる next_note_ids の更新を拒否する', async () => {
    const repo = createRepo()
    const b = await repo.createNote({ content: 'note B' })
    const a = await repo.createNote({
      content: 'note A',
      next_note_ids: [b.id],
    })

    await expect(
      repo.updateNote(b.id, { next_note_ids: [a.id] }),
    ).rejects.toThrow()
    await expect(
      repo.updateNote(a.id, { next_note_ids: [a.id] }),
    ).rejects.toThrow()
  })

  it('256文字を超える本文の作成・更新を拒否する', async () => {
    const repo = createRepo()
    const over = 'あ'.repeat(257)

    await expect(repo.createNote({ content: over })).rejects.toThrow(/256/)

    const valid = await repo.createNote({ content: 'あ'.repeat(256) })
    await expect(repo.updateNote(valid.id, { content: over })).rejects.toThrow(
      /256/,
    )
  })

  it('createLinkedNote で親の next_note_ids へ新規ノートを追加できる', async () => {
    const repo = createRepo()
    const parent = await repo.createNote({
      content: '親ノート',
      tagNames: ['設計'],
    })

    const child = await repo.createLinkedNote(parent.id, {
      content: '子ノート',
      tagNames: ['設計'],
    })

    const all = await repo.getAllNotes()
    const updatedParent = all.find((n) => n.id === parent.id)
    expect(updatedParent?.next_note_ids).toEqual([child.id])
  })

  it('通常ビルドでは deleteme のみ初期データ 3 件が投入され、revision は null で保存される', async () => {
    const initialRepo = createRepo(INITIAL_WORKSPACE_ID)
    const guideRepo = createRepo('wsguide')
    const customRepo = createRepo('wscustom')

    const initialNotes = await initialRepo.getAllNotes()
    const guideNotes = await guideRepo.getAllNotes()
    const customNotes = await customRepo.getAllNotes()

    expect(initialNotes).toHaveLength(3)
    expect(initialNotes.every((n) => n.next_note_ids.length === 0)).toBe(true)
    expect(guideNotes).toEqual([])
    expect(customNotes).toEqual([])

    const initialSnap = await snapshotStore.load(
      getLocalSnapshotKey(INITIAL_WORKSPACE_ID),
    )
    expect(initialSnap?.revision).toBeNull()

    await customRepo.createNote({ content: 'カスタム専用ノート' })
    expect((await customRepo.getAllNotes()).map((n) => n.content)).toEqual([
      'カスタム専用ノート',
    ])
    expect(
      (await initialRepo.getAllNotes()).some(
        (n) => n.content === 'カスタム専用ノート',
      ),
    ).toBe(false)
    const customSnap = await snapshotStore.load(getLocalSnapshotKey('wscustom'))
    expect(customSnap?.revision).toBeNull()
  })

  it('デモビルドでは 3 つのサンプルワークスペースごとにデータが投入され分離される', async () => {
    vi.stubEnv('VITE_IS_DEMO', 'true')
    const guideRepo = createRepo('wsguide')
    const settingsRepo = createRepo('wssettings')
    const logRepo = createRepo('wslog')
    const initialRepo = createRepo(INITIAL_WORKSPACE_ID)

    const guideNotes = await guideRepo.getAllNotes()
    const settingsNotes = await settingsRepo.getAllNotes()
    const logNotes = await logRepo.getAllNotes()
    const initialNotes = await initialRepo.getAllNotes()

    expect(guideNotes.length).toBeGreaterThan(0)
    expect(settingsNotes.length).toBeGreaterThan(0)
    expect(logNotes.length).toBeGreaterThan(0)
    expect(guideNotes[0]?.id).not.toBe(settingsNotes[0]?.id)
    expect(guideNotes[0]?.id).not.toBe(logNotes[0]?.id)
    expect(settingsNotes[0]?.id).not.toBe(logNotes[0]?.id)
    expect(initialNotes).toEqual([])

    const guideSnap = await snapshotStore.load(getLocalSnapshotKey('wsguide'))
    expect(guideSnap?.revision).toBeNull()
  })

  it('解決された初期ロケールに応じた初期データ付箋が投入される', async () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'en')
    const enRepo = createRepo(INITIAL_WORKSPACE_ID)
    const enNotes = await enRepo.getAllNotes()
    expect(
      enNotes.some((n) => n.content.includes('fragmenta Core Concepts')),
    ).toBe(true)

    localStorage.clear()
    snapshotStore = new InMemorySnapshotStore()
    localStorage.setItem(LOCALE_STORAGE_KEY, 'ja')
    const jaRepo = createRepo(INITIAL_WORKSPACE_ID)
    const jaNotes = await jaRepo.getAllNotes()
    expect(
      jaNotes.some((n) => n.content.includes('fragmenta の基本概念')),
    ).toBe(true)
  })

  it('日英双方の通常ビルド用初期データが 1 Workspace・連結なし 3 件で制約を満たす', () => {
    for (const locale of ['en', 'ja'] as const) {
      const workspaces = getInitialWorkspaces(locale)
      expect(workspaces).toHaveLength(1)
      expect(workspaces[0]?.id).toBe('deleteme')
      expect(workspaces[0]?.name).toBe('Tutorial')

      const bundle = getInitialSeedData(INITIAL_WORKSPACE_ID, locale)
      expect(bundle.notes.map((n) => n.id)).toEqual([
        'guide-schema-backup-notice',
        'guide-welcome',
        'guide-start-workspace',
      ])
      for (const note of bundle.notes) {
        expect(note.next_note_ids).toEqual([])
        expect(() => validateNoteContent(note.content)).not.toThrow()
        expect(note.content).not.toContain('デモ環境')
        expect(note.content).not.toContain('demo environment')
      }
      expect(getInitialSeedData('wsguide', locale)).toEqual({
        tags: [],
        notes: [],
      })
    }
  })

  it('日英双方のデモ用 3 つのサンプルワークスペースと全サンプル付箋が256文字制限・参照整合性を満たす', () => {
    for (const locale of ['en', 'ja'] as const) {
      const workspaces = getDemoWorkspaces(locale)
      expect(workspaces.map((w) => w.id)).toEqual([
        'wsguide',
        'wssettings',
        'wslog',
      ])
      const logWorkspace = workspaces.find((w) => w.id === 'wslog')
      expect(logWorkspace?.showNoteDate).toBe(true)
      expect(logWorkspace?.readOnlySortBy).toBe('created_at_desc')
      expect(logWorkspace?.noteDateFormat).toBe(
        locale === 'en' ? '%Y-%m-%d (%a) %H:%M' : '%Y/%m/%d(%a) %H:%M',
      )

      const bundles = getAllDemoSeedBundles(locale)
      for (const ws of workspaces) {
        const bundle = bundles[ws.id]
        expect(bundle).toBeDefined()
        const idSet = new Set(bundle.notes.map((n) => n.id))
        expect(idSet.size).toBe(bundle.notes.length)
        for (const note of bundle.notes) {
          expect(() => validateNoteContent(note.content)).not.toThrow()
          for (const nextId of note.next_note_ids) {
            expect(idSet.has(nextId)).toBe(true)
          }
        }
      }
    }
  })

  it('deleteTags で全ノートから対象タグを削除できる', async () => {
    const repo = createRepo('ws-tag-test')
    await repo.createNote({ content: 'ノート1', tagNames: ['帝国', '設計'] })
    await repo.createNote({ content: 'ノート2', tagNames: ['帝国'] })

    await repo.deleteTags(['帝国'])

    const notes = await repo.getAllNotes()
    expect(notes).toHaveLength(2)
    expect(
      notes.find((n) => n.content === 'ノート1')?.tags.map((t) => t.name),
    ).toEqual(['設計'])
    expect(notes.find((n) => n.content === 'ノート2')?.tags).toEqual([])
  })

  it('一括編集（タグ追加/解除・色変更・一括削除）とリンククリーンアップが動作する', async () => {
    const repo = createRepo('ws-bulk-test')
    const c = await repo.createNote({ content: 'C', tagNames: ['既存'] })
    const b = await repo.createNote({
      content: 'B',
      next_note_ids: [c.id],
      tagNames: ['既存'],
    })
    const a = await repo.createNote({
      content: 'A',
      next_note_ids: [b.id, c.id],
    })

    await repo.bulkAddTag([a.id, b.id], '既存')
    await repo.bulkUpdateColor([a.id, b.id], 'blue')
    let all = await repo.getAllNotes()
    expect(all.find((n) => n.id === a.id)?.tags.map((t) => t.name)).toEqual([
      '既存',
    ])
    expect(all.find((n) => n.id === b.id)?.tags.map((t) => t.name)).toEqual([
      '既存',
    ])
    expect(all.find((n) => n.id === a.id)?.color).toBe('blue')

    const updatedAtBeforePin = all.find((n) => n.id === a.id)?.updated_at
    await repo.bulkUpdatePinned([a.id, b.id], true)
    all = await repo.getAllNotes()
    expect(all.find((n) => n.id === a.id)?.is_pinned).toBe(true)
    expect(all.find((n) => n.id === b.id)?.is_pinned).toBe(true)
    expect(all.find((n) => n.id === a.id)?.updated_at).toBe(updatedAtBeforePin)

    await repo.bulkUpdatePinned([a.id], false)
    all = await repo.getAllNotes()
    expect(all.find((n) => n.id === a.id)?.is_pinned).toBe(false)
    expect(all.find((n) => n.id === b.id)?.is_pinned).toBe(true)
    expect(all.find((n) => n.id === a.id)?.updated_at).toBe(updatedAtBeforePin)

    await repo.bulkRemoveTag([a.id], '既存')
    all = await repo.getAllNotes()
    expect(all.find((n) => n.id === a.id)?.tags).toEqual([])

    await repo.bulkDeleteNotes([b.id])
    all = await repo.getAllNotes()
    expect(all.map((n) => n.id)).not.toContain(b.id)
    expect(all.find((n) => n.id === a.id)?.next_note_ids).toEqual([c.id])
  })

  it('新規作成時は sort_order のみが先頭採番され、updateNoteOrders で更新できる', async () => {
    const repo = createRepo('ws-sort-test')
    const first = await repo.createNote({ content: '1番目' })
    const second = await repo.createNote({ content: '2番目', is_pinned: true })
    expect(first.sort_order).toBe(0)
    expect(second.sort_order).toBe(-1)
    expect(second.pinned_sort_order).toBeUndefined()

    await repo.updateNoteOrders([
      { id: first.id, sort_order: 10 },
      { id: second.id, sort_order: 5 },
    ])
    const all = await repo.getAllNotes()
    expect(all.find((n) => n.id === first.id)?.sort_order).toBe(10)
    expect(all.find((n) => n.id === second.id)?.sort_order).toBe(5)
  })

  it('付箋の画像差し替え・削除時に孤立画像データが ImageStore から削除される', async () => {
    const imageStore = new InMemoryImageStore()
    const repo = createRepo('ws-img-test', imageStore)
    await imageStore.save('img-1', new Blob(['a'], { type: 'image/webp' }))
    await imageStore.save('img-2', new Blob(['b'], { type: 'image/webp' }))

    const note = await repo.createNote({
      content: '画像あり',
      image_id: 'img-1',
    })
    expect(await imageStore.get('img-1')).not.toBeNull()

    await repo.updateNote(note.id, { image_id: 'img-2' })
    expect(await imageStore.get('img-1')).toBeNull()
    expect(await imageStore.get('img-2')).not.toBeNull()

    await repo.deleteNote(note.id)
    expect(await imageStore.get('img-2')).toBeNull()
  })

  it('restoreSnapshot で削除前のノート・連結リンク・画像 Blob を復元できる', async () => {
    const imageStore = new InMemoryImageStore()
    const repo = createRepo('ws-undo-test', imageStore)
    await imageStore.save('img-undo', new Blob(['u'], { type: 'image/webp' }))

    const child = await repo.createNote({
      content: '子付箋',
      tagNames: ['タグA'],
    })
    const parent = await repo.createNote({
      content: '親付箋',
      tagNames: ['タグA'],
      image_id: 'img-undo',
      next_note_ids: [child.id],
    })

    const beforeNotes = await repo.getAllNotes()
    const savedBlob = await repo.getImageBlob('img-undo')
    expect(savedBlob).not.toBeNull()

    await repo.deleteNote(parent.id)
    expect((await repo.getAllNotes()).map((n) => n.id)).not.toContain(parent.id)
    expect(await imageStore.get('img-undo')).toBeNull()

    await repo.restoreSnapshot({
      notes: beforeNotes,
      images: savedBlob ? [{ id: 'img-undo', blob: savedBlob }] : [],
    })

    const restored = await repo.getAllNotes()
    expect(restored.map((n) => n.id)).toContain(parent.id)
    expect(restored.find((n) => n.id === parent.id)?.next_note_ids).toEqual([
      child.id,
    ])
    expect(await imageStore.get('img-undo')).not.toBeNull()
  })

  it('saveDecks / getDecks と deleteTags・restoreSnapshot でデッキを永続化・整合管理できる', async () => {
    const repo = createRepo('ws-decks')
    const otherRepo = createRepo('ws-other')

    await repo.saveDecks([
      {
        id: 'd1',
        name: '作業デッキ',
        sort_order: 0,
        conditions: {
          includedTagNames: ['仕事', 'TODO'],
          excludedTagNames: ['完了'],
          untaggedOnly: false,
          searchQuery: '',
        },
      },
    ])

    expect(await repo.getDecks()).toHaveLength(1)
    expect(await otherRepo.getDecks()).toEqual([])

    await repo.createNote({
      content: 'メモ',
      tagNames: ['仕事', 'TODO', '完了'],
    })
    await repo.deleteTags(['todo', '完了'])

    const afterDeleteTag = await repo.getDecks()
    expect(afterDeleteTag[0].conditions.includedTagNames).toEqual(['仕事'])
    expect(afterDeleteTag[0].conditions.excludedTagNames).toEqual([])

    await repo.restoreSnapshot({
      notes: [],
      decks: [
        {
          id: 'd-restored',
          name: '復元デッキ',
          conditions: {
            includedTagNames: [],
            excludedTagNames: [],
            untaggedOnly: true,
            searchQuery: '',
          },
        },
      ],
    })
    expect((await repo.getDecks()).map((d) => d.id)).toEqual(['d-restored'])
  })

  it('SnapshotStore 読込時に不正データ（色・存在しないリンク・循環参照・不正日付）を救済し警告を返す', async () => {
    await snapshotStore.save(getLocalSnapshotKey('ws-rescue'), {
      revision: null,
      updatedAt: '2026-12-01T00:00:00Z',
      decks: [],
      notes: [
        {
          id: 'n1',
          user_id: 'local-user',
          content: '循環',
          color: 'bad-color' as 'default',
          is_pinned: false,
          next_note_ids: ['n1', 'n2', 'ghost'],
          tags: [],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: 'invalid',
        },
        {
          id: 'n2',
          user_id: 'local-user',
          content: '子',
          color: 'green',
          is_pinned: false,
          next_note_ids: ['n1'],
          tags: [],
          created_at: 'bad1',
          updated_at: 'bad2',
        },
      ],
    })

    const repo = createRepo('ws-rescue')
    const notes = await repo.getAllNotes()
    expect(notes).toHaveLength(2)
    expect(notes[0].color).toBe('default')
    expect(notes[0].next_note_ids).toEqual(['n2'])
    expect(notes[0].updated_at).toBe('2026-12-01T00:00:00Z')
    expect(notes[1].next_note_ids).toEqual([])
    expect(Number.isNaN(Date.parse(notes[1].created_at))).toBe(false)

    const warnings = repo.consumeRepairWarnings()
    expect(warnings).toHaveLength(2)
    expect(repo.consumeRepairWarnings()).toEqual([])
  })

  it('ノート削除時に getProtectedImageIds で保護されている画像は ImageStore から削除しない', async () => {
    const imageStore = new InMemoryImageStore()
    await imageStore.save('img-shared', new Blob(['shared']))
    await imageStore.save('img-local-only', new Blob(['only']))

    const repo = createRepo(
      'ws-protected',
      imageStore,
      async () => new Set(['img-shared']),
    )
    const n1 = await repo.createNote({
      content: '共有画像',
      image_id: 'img-shared',
    })
    const n2 = await repo.createNote({
      content: '単独画像',
      image_id: 'img-local-only',
    })

    await repo.deleteNote(n1.id)
    await repo.deleteNote(n2.id)

    expect(await imageStore.get('img-shared')).not.toBeNull()
    expect(await imageStore.get('img-local-only')).toBeNull()
  })

  it('renameTag で単一リネーム・大文字小文字変更・別タグへの統合ができる', async () => {
    const repo = createRepo('ws-rename')
    await repo.createNote({ content: 'n1', tagNames: ['Draft', 'Target'] })
    await repo.createNote({ content: 'n2', tagNames: ['Draft'] })
    await repo.saveDecks([
      {
        id: 'd1',
        name: 'D1',
        conditions: {
          includedTagNames: ['Draft', 'Target'],
          excludedTagNames: [],
          untaggedOnly: false,
          searchQuery: '',
        },
      },
    ])

    // 1. 同一タグの大文字・小文字変更
    await repo.renameTag('Draft', 'draft')
    expect((await repo.getAllTags()).map((t) => t.name)).toEqual([
      'draft',
      'Target',
    ])
    expect((await repo.getDecks())[0].conditions.includedTagNames).toEqual([
      'draft',
      'Target',
    ])

    // 2. 新規名への単一リネーム
    await repo.renameTag('draft', 'Pending')
    expect((await repo.getAllTags()).map((t) => t.name)).toEqual([
      'Pending',
      'Target',
    ])

    // 3. 別タグ（target -> Target）への重複統合（ノート内・Deck 内タグも重複除去）
    await repo.renameTag('Pending', 'target')
    const allTags = await repo.getAllTags()
    expect(allTags.map((t) => t.name)).toEqual(['Target'])
    const notes = await repo.getAllNotes()
    for (const note of notes) {
      expect(note.tags.map((t) => t.name)).toEqual(['Target'])
    }
    expect((await repo.getDecks())[0].conditions.includedTagNames).toEqual([
      'Target',
    ])
  })
})
