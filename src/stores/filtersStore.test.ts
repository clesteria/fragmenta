import { createRoot, createSignal } from 'solid-js'
import { describe, expect, it } from 'vitest'
import type { Deck, Note, Tag, TagConfig } from '../types'
import { createFiltersStore } from './filtersStore'

const TAG_A: Tag = { id: 't1', user_id: 'u1', name: 'tag-a' }
const TAG_B: Tag = { id: 't2', user_id: 'u1', name: 'tag-b' }

function makeNote(id: string, tags: Tag[], content = `note ${id}`): Note {
  return {
    id,
    user_id: 'u1',
    next_note_ids: [],
    content,
    color: 'default',
    is_pinned: false,
    created_at: '2026-12-01T00:00:00.000Z',
    updated_at: '2026-12-01T00:00:00.000Z',
    tags,
  }
}

describe('createFiltersStore', () => {
  it('タグ絞り込み・除外・デッキ絞り込み・resetKey変化によるクリアがリアクティブに動作する', () => {
    createRoot((dispose) => {
      try {
        const [notes] = createSignal<Note[]>([
          makeNote('n1', [TAG_A]),
          makeNote('n2', [TAG_A, TAG_B]),
          makeNote('n3', [TAG_B]),
          makeNote('n4', []),
        ])
        const [tags] = createSignal<Tag[]>([TAG_A, TAG_B])
        const [tagConfigs] = createSignal<TagConfig[]>([])
        const [decks] = createSignal<Deck[]>([
          {
            id: 'd1',
            name: 'Deck A',
            conditions: {
              includedTagNames: ['tag-a'],
              excludedTagNames: [],
              untaggedOnly: false,
              searchQuery: '',
            },
          },
        ])
        const [resetKey, setResetKey] = createSignal('ws-1')

        const store = createFiltersStore({
          notes,
          tags,
          tagConfigs,
          decks,
          resetKey,
        })

        expect(store.filteredNotes().map((n) => n.id)).toEqual([
          'n1',
          'n2',
          'n3',
          'n4',
        ])
        expect(store.untaggedCount()).toBe(1)

        store.selectTag('t1')
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

        store.excludeTag('t2')
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1'])

        store.clearFilters()
        expect(store.filteredNotes()).toHaveLength(4)

        store.selectDeck('d1')
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

        setResetKey('ws-2')
        expect(store.includedDeckIds()).toEqual([])
        expect(store.filteredNotes()).toHaveLength(4)
      } finally {
        dispose()
      }
    })
  })

  it('clearFilters(recordUndo=true) 後に undoClearFilters で条件・検索語を復元でき、dismissFilterUndo で破棄できる', () => {
    createRoot((dispose) => {
      try {
        const [notes] = createSignal<Note[]>([
          makeNote('n1', [TAG_A], 'alpha'),
          makeNote('n2', [TAG_A, TAG_B], 'beta'),
        ])
        const [tags] = createSignal<Tag[]>([TAG_A, TAG_B])
        const [tagConfigs] = createSignal<TagConfig[]>([])
        const [decks] = createSignal<Deck[]>([])
        const [resetKey] = createSignal('ws-1')

        const store = createFiltersStore({
          notes,
          tags,
          tagConfigs,
          decks,
          resetKey,
        })

        store.selectTag('t1')
        store.setSearchQuery('alpha')
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1'])

        store.clearFilters({ includeSearch: true, recordUndo: true })
        expect(store.selectedTagIds()).toEqual([])
        expect(store.searchQuery()).toBe('')
        expect(store.filterUndo()).not.toBeNull()
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

        store.undoClearFilters()
        expect(store.selectedTagIds()).toEqual(['t1'])
        expect(store.searchQuery()).toBe('alpha')
        expect(store.filterUndo()).toBeNull()
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1'])

        store.clearFilters({ includeSearch: true, recordUndo: true })
        expect(store.filterUndo()).not.toBeNull()
        store.dismissFilterUndo()
        expect(store.filterUndo()).toBeNull()
      } finally {
        dispose()
      }
    })
  })

  it('pruneMissingTagIds と removeDeletedTagIdsFromSelection で selectedTagIds・excludedTagIds 双方から消滅タグを除去できる', () => {
    createRoot((dispose) => {
      try {
        const [notes] = createSignal<Note[]>([])
        const [tags] = createSignal<Tag[]>([
          { id: 't1', name: 'tag1', user_id: 'u1' },
          { id: 't2', name: 'tag2', user_id: 'u1' },
          { id: 't3', name: 'tag3', user_id: 'u1' },
        ])
        const [tagConfigs] = createSignal<TagConfig[]>([])
        const [decks] = createSignal<Deck[]>([])
        const [resetKey] = createSignal('ws-1')

        const store = createFiltersStore({
          notes,
          tags,
          tagConfigs,
          decks,
          resetKey,
        })

        store.selectTag('t1')
        store.excludeTag('t2')
        store.excludeTag('t3')
        expect(store.selectedTagIds()).toEqual(['t1'])
        expect(store.excludedTagIds()).toEqual(['t2', 't3'])

        // 存在しないタグID（t1, t2）を pruneMissingTagIds で除去する
        store.pruneMissingTagIds(new Set(['t3']))
        expect(store.selectedTagIds()).toEqual([])
        expect(store.excludedTagIds()).toEqual(['t3'])

        // removeDeletedTagIdsFromSelection でも excludedTagIds から除去される
        store.selectTag('t1')
        store.removeDeletedTagIdsFromSelection(new Set(['t1', 't3']))
        expect(store.selectedTagIds()).toEqual([])
        expect(store.excludedTagIds()).toEqual([])
      } finally {
        dispose()
      }
    })
  })

  it('imageCount / chainedCount の算出と Image / Chained フィルタの Include / Exclude / Undo が動作する', () => {
    createRoot((dispose) => {
      try {
        const [notes] = createSignal<Note[]>([
          {
            ...makeNote('n1', [TAG_A]),
            image_id: 'img-1',
            next_note_ids: ['n2'],
          },
          makeNote('n2', [TAG_B]),
          makeNote('n3', []),
        ])
        const [tags] = createSignal<Tag[]>([TAG_A, TAG_B])
        const [tagConfigs] = createSignal<TagConfig[]>([])
        const [decks] = createSignal<Deck[]>([])
        const [resetKey] = createSignal('ws-1')

        const store = createFiltersStore({
          notes,
          tags,
          tagConfigs,
          decks,
          resetKey,
        })

        expect(store.untaggedCount()).toBe(1)
        expect(store.imageCount()).toBe(1)
        expect(store.chainedCount()).toBe(2)

        // Image Include -> Exclude 切り替え
        store.selectImage()
        expect(store.mediaFilter()).toBe('with_image')
        expect(store.excludedMediaFilter()).toBeNull()
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1'])

        store.excludeImage()
        expect(store.mediaFilter()).toBeNull()
        expect(store.excludedMediaFilter()).toBe('with_image')
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n2', 'n3'])

        store.clearExcludedMediaFilter()

        // Chained Include -> Exclude 切り替え -> Undo
        store.selectChained()
        expect(store.chainedOnly()).toBe(true)
        expect(store.excludeChained()).toBe(false)
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

        store.selectExcludeChained()
        expect(store.chainedOnly()).toBe(false)
        expect(store.excludeChained()).toBe(true)
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n3'])

        store.clearFilters({ recordUndo: true })
        expect(store.excludeChained()).toBe(false)
        expect(store.filteredNotes().map((n) => n.id)).toEqual([
          'n1',
          'n2',
          'n3',
        ])

        store.undoClearFilters()
        expect(store.excludeChained()).toBe(true)
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n3'])
      } finally {
        dispose()
      }
    })
  })

  it('pinnedCount の算出と Pinned フィルタの Include / Exclude / 解除 / Undo が動作する', () => {
    createRoot((dispose) => {
      try {
        const [notes] = createSignal<Note[]>([
          { ...makeNote('p1', [TAG_A]), is_pinned: true },
          { ...makeNote('n1', [TAG_B]), is_pinned: false },
          makeNote('n2', []),
        ])
        const [tags] = createSignal<Tag[]>([TAG_A, TAG_B])
        const [tagConfigs] = createSignal<TagConfig[]>([])
        const [decks] = createSignal<Deck[]>([])
        const [resetKey] = createSignal('ws-1')

        const store = createFiltersStore({
          notes,
          tags,
          tagConfigs,
          decks,
          resetKey,
        })

        expect(store.pinnedCount()).toBe(1)

        // Include
        store.selectPinned()
        expect(store.pinnedOnly()).toBe(true)
        expect(store.excludePinned()).toBe(false)
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['p1'])

        // Exclude 切り替え
        store.selectExcludePinned()
        expect(store.pinnedOnly()).toBe(false)
        expect(store.excludePinned()).toBe(true)
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

        // Undo 復元
        store.clearFilters({ recordUndo: true })
        expect(store.excludePinned()).toBe(false)
        expect(store.filteredNotes().map((n) => n.id)).toEqual([
          'p1',
          'n1',
          'n2',
        ])

        store.undoClearFilters()
        expect(store.excludePinned()).toBe(true)
        expect(store.filteredNotes().map((n) => n.id)).toEqual(['n1', 'n2'])

        // 個別解除
        store.clearExcludePinned()
        expect(store.excludePinned()).toBe(false)

        store.selectPinned()
        store.clearPinned()
        expect(store.pinnedOnly()).toBe(false)
      } finally {
        dispose()
      }
    })
  })
})
