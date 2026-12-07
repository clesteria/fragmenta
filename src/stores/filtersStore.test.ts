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

      dispose()
    })
  })
})
