import { describe, expect, it } from 'vitest'
import { countActiveFilterConditions } from './filterBreadcrumbUtils'

describe('countActiveFilterConditions', () => {
  it('すべての条件が空のときは 0 を返す', () => {
    expect(
      countActiveFilterConditions({
        selectedDecks: [],
        excludedDecks: [],
        selectedTags: [],
        excludedTags: [],
        untaggedOnly: false,
        excludeUntagged: false,
        mediaFilter: null,
        excludedMediaFilter: null,
        selectedColors: [],
        excludedColors: [],
        searchQuery: '   ',
      }),
    ).toBe(0)
  })

  it('含む・除外条件と検索クエリを合算して返す', () => {
    expect(
      countActiveFilterConditions({
        selectedDecks: [{ id: 'd1', name: 'd', conditions: {} }] as never,
        excludedDecks: [],
        selectedTags: [{ id: 't1', user_id: 'u', name: 'tag' }],
        excludedTags: [{ id: 't2', user_id: 'u', name: 'ex' }],
        untaggedOnly: true,
        excludeUntagged: false,
        mediaFilter: 'with_image',
        excludedMediaFilter: null,
        selectedColors: ['red', 'blue'],
        excludedColors: ['gray'],
        searchQuery: 'keyword',
      }),
    ).toBe(9)
  })
})
