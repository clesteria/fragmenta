import { describe, expect, it } from 'vitest'
import type { ExportedNote } from '../domain'
import type { Deck, Note, Tag } from '../types'
import {
  appendUniqueWarnings,
  applyBulkAddTag,
  applyBulkDeleteNotes,
  applyBulkRemoveTag,
  applyBulkUpdateColor,
  applyBulkUpdatePinned,
  applyCreateLinkedNote,
  applyCreateNote,
  applyDeleteNote,
  applyDeleteTags,
  applyRenameTag,
  applyUpdateNote,
  applyUpdateNoteOrders,
  buildTagsForNote,
  collectReferencedImageIds,
  findOrphanedImageIds,
  rescueSnapshotNotes,
} from './noteOperations'

const NOW = '2026-01-02T00:00:00.000Z'
const USER_ID = 'test-user'

function makeNote(overrides: Partial<Note> = {}): Note {
  return {
    id: 'n1',
    user_id: USER_ID,
    next_note_ids: [],
    content: 'hello',
    color: 'default',
    is_pinned: false,
    sort_order: 100,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    tags: [],
    ...overrides,
  }
}

function makeExported(overrides: Partial<ExportedNote> = {}): ExportedNote {
  return {
    id: 'n1',
    user_id: USER_ID,
    next_note_ids: [],
    content: 'hello',
    color: 'default',
    is_pinned: false,
    sort_order: 100,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    tags: [],
    ...overrides,
  }
}

describe('noteOperations', () => {
  describe('appendUniqueWarnings', () => {
    it('未登録の警告のみ重複なく追記する', () => {
      const target = ['warn-1']
      appendUniqueWarnings(target, ['warn-1', 'warn-2', 'warn-2', 'warn-3'])
      expect(target).toEqual(['warn-1', 'warn-2', 'warn-3'])
    })
  })

  describe('rescueSnapshotNotes', () => {
    it('不正要素を修復して警告を返す', () => {
      const result = rescueSnapshotNotes(
        [
          {
            id: 'n1',
            content: 'ok',
            tags: ['a'],
          },
          null,
        ],
        { defaultUserId: USER_ID, locale: 'ja' },
      )
      expect(result.repaired).toBe(true)
      expect(result.notes).toHaveLength(1)
      expect(result.notes[0]?.user_id).toBe(USER_ID)
      expect(result.warnings.length).toBeGreaterThan(0)
    })
  })

  describe('buildTagsForNote', () => {
    it('既存タグを大文字小文字無視で再利用し、新規タグを生成する', () => {
      const existing: Tag[] = [
        { id: 'tag:work', user_id: USER_ID, name: 'Work' },
      ]
      const result = buildTagsForNote(
        [' work ', 'WORK', 'NewTag', ''],
        existing,
        USER_ID,
      )
      expect(result).toEqual([
        { id: 'tag:work', user_id: USER_ID, name: 'Work' },
        { id: 'tag:newtag', user_id: USER_ID, name: 'NewTag' },
      ])
    })

    it('undefined の場合は空配列を返す', () => {
      expect(buildTagsForNote(undefined, [], USER_ID)).toEqual([])
    })
  })

  describe('collectReferencedImageIds / findOrphanedImageIds', () => {
    it('参照画像 ID の重複除去と孤立 ID 抽出を行う', () => {
      const prev = [
        { image_id: 'img-1' },
        { image_id: 'img-2' },
        { image_id: 'img-1' },
        { image_id: null },
      ]
      const next = [{ image_id: 'img-2' }, { image_id: 'img-3' }]
      expect(collectReferencedImageIds(prev)).toEqual(['img-1', 'img-2'])
      expect(findOrphanedImageIds(prev, next)).toEqual(['img-1'])
      expect(findOrphanedImageIds([], next)).toEqual([])
    })
  })

  describe('applyCreateNote', () => {
    it('先頭に新規ノートを追加し sort_order を既存最小値より小さくする', () => {
      const existing = [makeNote({ id: 'n1', sort_order: 100 })]
      const result = applyCreateNote(
        existing,
        [],
        {
          content: 'created',
          tagNames: ['alpha'],
          next_note_ids: ['n1', 'n1'],
          image_id: 'img-1',
        },
        {
          userId: USER_ID,
          createdId: 'n2',
          now: NOW,
          validateLinkTargets: true,
        },
      )
      expect(result).toHaveLength(2)
      expect(result[0]).toMatchObject({
        id: 'n2',
        content: 'created',
        next_note_ids: ['n1'],
        image_id: 'img-1',
        created_at: NOW,
        updated_at: NOW,
      })
      expect(result[0]!.sort_order).toBeLessThan(100)
      expect(result[0]!.tags.map((t) => t.name)).toEqual(['alpha'])
    })

    it('validateLinkTargets が true のとき存在しないリンク先でエラーを投げる', () => {
      expect(() =>
        applyCreateNote(
          [makeNote({ id: 'n1' })],
          [],
          { content: 'x', next_note_ids: ['missing'] },
          {
            userId: USER_ID,
            createdId: 'n2',
            now: NOW,
            validateLinkTargets: true,
          },
        ),
      ).toThrow()
    })

    it('validateLinkTargets が false のときはリンク先存在チェックを行わない', () => {
      const result = applyCreateNote(
        [],
        [],
        { content: 'x', next_note_ids: ['missing'] },
        { userId: USER_ID, createdId: 'n2', now: NOW },
      )
      expect(result[0]?.next_note_ids).toEqual(['missing'])
    })
  })

  describe('applyCreateLinkedNote', () => {
    it('親ノートの next_note_ids へ新規ノート ID を追加する', () => {
      const parent = makeNote({ id: 'parent', next_note_ids: [] })
      const result = applyCreateLinkedNote(
        [parent],
        [],
        'parent',
        { content: 'child' },
        { userId: USER_ID, createdId: 'child', now: NOW },
      )
      expect(result).toHaveLength(2)
      expect(result[0]?.id).toBe('child')
      expect(result[1]?.next_note_ids).toEqual(['child'])
      expect(result[1]?.updated_at).toBe(NOW)
    })

    it('親ノートが存在しない場合はエラーを投げる', () => {
      expect(() =>
        applyCreateLinkedNote(
          [],
          [],
          'missing',
          { content: 'child' },
          { userId: USER_ID, createdId: 'child', now: NOW },
        ),
      ).toThrow()
    })
  })

  describe('applyUpdateNote', () => {
    it('対象ノートのフィールドとタグを更新する', () => {
      const n1 = makeNote({ id: 'n1', content: 'old', image_id: 'img-1' })
      const n2 = makeNote({ id: 'n2', content: 'other' })
      const result = applyUpdateNote(
        [n1, n2],
        [{ id: 'tag:keep', user_id: USER_ID, name: 'Keep' }],
        'n1',
        {
          content: 'new',
          color: 'blue',
          is_pinned: true,
          tagNames: ['keep'],
          next_note_ids: ['n2'],
        },
        { userId: USER_ID, now: NOW, validateLinkTargets: true },
      )
      expect(result[0]).toMatchObject({
        id: 'n1',
        content: 'new',
        color: 'blue',
        is_pinned: true,
        image_id: 'img-1',
        next_note_ids: ['n2'],
        updated_at: NOW,
      })
      expect(result[0]?.tags).toEqual([
        { id: 'tag:keep', user_id: USER_ID, name: 'Keep' },
      ])
    })

    it('循環参照や存在しない対象でエラーを投げる', () => {
      const n1 = makeNote({ id: 'n1', next_note_ids: ['n2'] })
      const n2 = makeNote({ id: 'n2', next_note_ids: [] })
      expect(() =>
        applyUpdateNote(
          [n1, n2],
          [],
          'n2',
          { next_note_ids: ['n1'] },
          { userId: USER_ID, now: NOW },
        ),
      ).toThrow()
      expect(() =>
        applyUpdateNote(
          [n1],
          [],
          'missing',
          { content: 'a' },
          { userId: USER_ID, now: NOW },
        ),
      ).toThrow()
    })
  })

  describe('applyDeleteNote / applyBulkDeleteNotes', () => {
    it('単体削除でリンクを張り直し、一括削除でリンクを掃除する', () => {
      const n1 = makeNote({ id: 'n1', next_note_ids: ['n2'] })
      const n2 = makeNote({ id: 'n2', next_note_ids: ['n3'] })
      const n3 = makeNote({ id: 'n3', next_note_ids: [] })

      const afterSingle = applyDeleteNote([n1, n2, n3], 'n2', NOW)
      expect(afterSingle.map((n) => n.id)).toEqual(['n1', 'n3'])
      expect(afterSingle[0]?.next_note_ids).toEqual(['n3'])

      const afterBulk = applyBulkDeleteNotes([n1, n2, n3], ['n2', 'n3'], NOW)
      expect(afterBulk.map((n) => n.id)).toEqual(['n1'])
      expect(afterBulk[0]?.next_note_ids).toEqual([])
    })
  })

  describe('一括更新系ヘルパー', () => {
    it('bulkAddTag / bulkRemoveTag / bulkUpdateColor / bulkUpdatePinned / updateNoteOrders が動作する', () => {
      const n1 = makeNote({ id: 'n1', sort_order: 10 })
      const n2 = makeNote({ id: 'n2', sort_order: 20 })

      const added = applyBulkAddTag([n1, n2], [], ['n1'], 'TagA', {
        userId: USER_ID,
        now: NOW,
      })
      expect(added[0]?.tags.map((t) => t.name)).toEqual(['TagA'])
      expect(added[1]?.tags).toEqual([])

      // 重複追加は無視
      const addedAgain = applyBulkAddTag(
        added,
        added[0]!.tags,
        ['n1'],
        'taga',
        {
          userId: USER_ID,
          now: NOW,
        },
      )
      expect(addedAgain[0]?.tags).toHaveLength(1)

      const removed = applyBulkRemoveTag(added, ['n1'], 'TAGA', NOW)
      expect(removed[0]?.tags).toEqual([])

      const colored = applyBulkUpdateColor(removed, ['n2'], 'amber', NOW)
      expect(colored[0]?.color).toBe('default')
      expect(colored[1]?.color).toBe('amber')

      const pinned = applyBulkUpdatePinned(colored, ['n1'], true)
      expect(pinned[0]?.is_pinned).toBe(true)
      expect(pinned[1]?.is_pinned).toBe(false)

      const ordered = applyUpdateNoteOrders(pinned, [
        { id: 'n1', sort_order: 5, pinned_sort_order: 1 },
      ])
      expect(ordered[0]?.sort_order).toBe(5)
      expect(ordered[0]?.pinned_sort_order).toBe(1)
      expect(ordered[1]?.sort_order).toBe(20)
    })
  })

  describe('applyDeleteTags / applyRenameTag', () => {
    it('タグ削除でノートと Deck の両方からタグを除去する', () => {
      const notes = [makeExported({ id: 'n1', tags: ['Alpha', 'Beta'] })]
      const decks: Deck[] = [
        {
          id: 'd1',
          name: 'Deck',
          conditions: {
            includedTagNames: ['Alpha', 'Beta'],
            excludedTagNames: [],
            untaggedOnly: false,
            searchQuery: '',
          },
        },
      ]
      const result = applyDeleteTags(notes, decks, ['alpha'])
      expect(result).not.toBeNull()
      expect(result?.notes[0]?.tags).toEqual(['Beta'])
      expect(result?.decks[0]?.conditions.includedTagNames).toEqual(['Beta'])
      expect(applyDeleteTags(notes, decks, ['  '])).toBeNull()
    })

    it('タグ改名で重複タグを統合し Deck も更新する', () => {
      const notes = [
        makeExported({ id: 'n1', tags: ['Old', 'New'] }),
        makeExported({ id: 'n2', tags: ['Old'] }),
      ]
      const decks: Deck[] = [
        {
          id: 'd1',
          name: 'Deck',
          conditions: {
            includedTagNames: ['Old'],
            excludedTagNames: ['Old'],
            untaggedOnly: false,
            searchQuery: '',
          },
        },
      ]
      const result = applyRenameTag(notes, decks, 'old', 'new')
      expect(result).not.toBeNull()
      expect(result?.notes[0]?.tags).toEqual(['New'])
      expect(result?.notes[1]?.tags).toEqual(['New'])
      expect(result?.decks[0]?.conditions.includedTagNames).toEqual(['New'])
      expect(result?.decks[0]?.conditions.excludedTagNames).toEqual(['New'])
      expect(applyRenameTag(notes, decks, 'missing', 'x')).toBeNull()
      expect(applyRenameTag(notes, decks, 'Old', 'Old')).toBeNull()
    })
  })
})
