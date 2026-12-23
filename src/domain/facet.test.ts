import { describe, expect, it } from 'vitest'
import { extractTagFacets, filterNotes, getMatchingDeckIds } from './facet'
import type { Deck, Note, Tag } from '../types'

const tag = (id: string, name: string): Tag => ({ id, user_id: 'u1', name })

const makeNote = (
  id: string,
  content: string,
  tags: Tag[] = [],
  options: { color?: Note['color']; image_id?: string } = {},
): Note => ({
  id,
  user_id: 'u1',
  next_note_ids: [],
  content,
  color: options.color ?? 'default',
  image_id: options.image_id,
  is_pinned: false,
  created_at: '2026-11-17T00:00:00Z',
  updated_at: '2026-11-17T00:00:00Z',
  tags,
})

const tDesign = tag('t1', '設計')
const tUi = tag('t2', 'UI')
const tResearch = tag('t3', '調査')
const tOps = tag('t4', '運用')

describe('filterNotes', () => {
  const notes: Note[] = [
    makeNote('n1', '設計とUIのメモ', [tDesign, tUi]),
    makeNote('n2', '設計と調査のメモ', [tDesign, tResearch]),
    makeNote('n3', '運用のチェックリスト', [tDesign, tUi, tOps]),
    makeNote('n4', '未整理のアイデア断片', []),
  ]

  it('条件なしの場合は全付箋を返す', () => {
    const result = filterNotes(notes, {
      selectedTagIds: [],
      untaggedOnly: false,
      searchQuery: '',
    })
    expect(result.map((n) => n.id)).toEqual(['n1', 'n2', 'n3', 'n4'])
  })

  it('選択タグのAND条件で絞り込む', () => {
    const result = filterNotes(notes, {
      selectedTagIds: ['t1', 't2'],
      untaggedOnly: false,
      searchQuery: '',
    })
    expect(result.map((n) => n.id)).toEqual(['n1', 'n3'])
  })

  it('untaggedOnly が true の場合はタグなし付箋のみ返す', () => {
    const result = filterNotes(notes, {
      selectedTagIds: ['t1'],
      untaggedOnly: true,
      searchQuery: '',
    })
    expect(result.map((n) => n.id)).toEqual(['n4'])
  })

  it('excludeUntagged が true の場合はタグなし付箋を除外しタグあり付箋のみ返す', () => {
    const result = filterNotes(notes, {
      selectedTagIds: [],
      untaggedOnly: false,
      excludeUntagged: true,
      searchQuery: '',
    })
    expect(result.map((n) => n.id)).toEqual(['n1', 'n2', 'n3'])
  })

  it('excludeUntagged と untaggedOnly が同時に true の場合は該当なしになる', () => {
    const result = filterNotes(notes, {
      selectedTagIds: [],
      untaggedOnly: true,
      excludeUntagged: true,
      searchQuery: '',
    })
    expect(result).toEqual([])
  })

  it('searchQuery で本文を大文字小文字区別なく部分一致検索する', () => {
    const notesWithEn = [
      ...notes,
      makeNote('n5', 'Design Pattern notes', [tResearch]),
    ]
    const result = filterNotes(notesWithEn, {
      selectedTagIds: [],
      untaggedOnly: false,
      searchQuery: 'DESIGN',
    })
    expect(result.map((n) => n.id)).toEqual(['n5'])
  })

  it('mediaFilter で画像あり・画像なしを絞り込める', () => {
    const mediaNotes = [
      makeNote('m1', '画像あり', [tDesign], { image_id: 'img-1' }),
      makeNote('m2', '画像なし', [tDesign]),
    ]
    expect(
      filterNotes(mediaNotes, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '',
        mediaFilter: 'with_image',
      }).map((n) => n.id),
    ).toEqual(['m1'])
    expect(
      filterNotes(mediaNotes, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '',
        mediaFilter: 'without_image',
      }).map((n) => n.id),
    ).toEqual(['m2'])
  })

  it('selectedColors で複数色の OR 絞り込みと未分類との AND 併用ができる', () => {
    const colorNotes = [
      makeNote('c1', '赤タグあり', [tDesign], { color: 'red' }),
      makeNote('c2', '青未分類', [], { color: 'blue', image_id: 'img-2' }),
      makeNote('c3', '緑未分類', [], { color: 'green' }),
    ]
    expect(
      filterNotes(colorNotes, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '',
        selectedColors: ['red', 'blue'],
      }).map((n) => n.id),
    ).toEqual(['c1', 'c2'])

    expect(
      filterNotes(colorNotes, {
        selectedTagIds: [],
        untaggedOnly: true,
        searchQuery: '',
        mediaFilter: 'with_image',
        selectedColors: ['red', 'blue'],
      }).map((n) => n.id),
    ).toEqual(['c2'])
  })

  it('除外条件（タグ・画像・色・先頭マイナス検索）で付箋を除外できる', () => {
    const targetNotes = [
      makeNote('e1', '設計メモ alpha', [tDesign, tUi], {
        color: 'red',
        image_id: 'img-1',
      }),
      makeNote('e2', '調査メモ beta', [tDesign, tResearch], { color: 'blue' }),
      makeNote('e3', '運用メモ gamma', [tOps], { color: 'green' }),
    ]

    expect(
      filterNotes(targetNotes, {
        selectedTagIds: [],
        excludedTagIds: ['t3'],
        untaggedOnly: false,
        searchQuery: '',
      }).map((n) => n.id),
    ).toEqual(['e1', 'e3'])

    expect(
      filterNotes(targetNotes, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '',
        excludedMediaFilter: 'with_image',
        excludedColors: ['green'],
      }).map((n) => n.id),
    ).toEqual(['e2'])

    // 先頭 '-' プレフィクスで単一フレーズ除外、'-' のみ入力中は無効果
    expect(
      filterNotes(targetNotes, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '-beta',
      }).map((n) => n.id),
    ).toEqual(['e1', 'e3'])

    expect(
      filterNotes(targetNotes, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '-',
      }).map((n) => n.id),
    ).toEqual(['e1', 'e2', 'e3'])
  })

  it('chainedOnly / excludeChained で連結グループに属する付箋を絞り込み・除外できる', () => {
    const chainParent = {
      ...makeNote('ch1', '親', [tDesign]),
      next_note_ids: ['ch2'],
    }
    const chainChild = {
      ...makeNote('ch2', '子', []),
      next_note_ids: ['ch3'],
    }
    const chainGrandchild = makeNote('ch3', '孫', [])
    const standalone = makeNote('st1', '単独', [tDesign])
    const all = [chainParent, chainChild, chainGrandchild, standalone]

    expect(
      filterNotes(all, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '',
        chainedOnly: true,
      }).map((n) => n.id),
    ).toEqual(['ch1', 'ch2', 'ch3'])

    expect(
      filterNotes(all, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '',
        excludeChained: true,
      }).map((n) => n.id),
    ).toEqual(['st1'])

    // chainedOnly と untaggedOnly の併用（連結グループ内の未タグ付箋のみ）
    expect(
      filterNotes(all, {
        selectedTagIds: [],
        untaggedOnly: true,
        searchQuery: '',
        chainedOnly: true,
      }).map((n) => n.id),
    ).toEqual(['ch2', 'ch3'])
  })

  it('pinnedOnly / excludePinned でピン留め付箋を絞り込み・除外し、両方指定時は pinnedOnly を優先する', () => {
    const pinnedA = { ...makeNote('p1', 'ピン1', [tDesign]), is_pinned: true }
    const pinnedB = { ...makeNote('p2', 'ピン2', []), is_pinned: true }
    const normal = { ...makeNote('n1', '通常', [tDesign]), is_pinned: false }
    const all = [pinnedA, pinnedB, normal]

    expect(
      filterNotes(all, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '',
        pinnedOnly: true,
      }).map((n) => n.id),
    ).toEqual(['p1', 'p2'])

    expect(
      filterNotes(all, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '',
        excludePinned: true,
      }).map((n) => n.id),
    ).toEqual(['n1'])

    // 両方指定時は pinnedOnly を優先（excludePinned を無効化）
    expect(
      filterNotes(all, {
        selectedTagIds: [],
        untaggedOnly: false,
        searchQuery: '',
        pinnedOnly: true,
        excludePinned: true,
      }).map((n) => n.id),
    ).toEqual(['p1', 'p2'])
  })
})

describe('extractTagFacets', () => {
  const notes: Note[] = [
    makeNote('n1', 'A', [tDesign, tUi]),
    makeNote('n2', 'B', [tDesign, tResearch]),
    makeNote('n3', 'C', [tDesign, tUi, tOps]),
  ]

  it('選択済みタグと除外済みタグを候補から除外し、出現数降順・タグ名昇順で返す', () => {
    const facets = extractTagFacets(notes, ['t1'], ['t3'])
    expect(facets.map((f) => ({ name: f.tag.name, count: f.count }))).toEqual([
      { name: 'UI', count: 2 },
      { name: '運用', count: 1 },
    ])
  })

  it('デッキ条件と通常のタグ・除外条件を組み合わせて絞り込める', () => {
    const decks = [
      {
        id: 'd1',
        name: '設計デッキ',
        conditions: {
          includedTagNames: ['設計'],
          excludedTagNames: [],
          untaggedOnly: false,
          searchQuery: '',
        },
      },
      {
        id: 'd2',
        name: '運用デッキ',
        conditions: {
          includedTagNames: ['運用'],
          excludedTagNames: [],
          untaggedOnly: false,
          searchQuery: '',
        },
      },
    ]

    const result = filterNotes(notes, {
      selectedTagIds: ['t2'],
      untaggedOnly: false,
      searchQuery: '',
      includedDeckIds: ['d1'],
      excludedDeckIds: ['d2'],
      decks,
    })

    expect(result.map((n) => n.id)).toEqual(['n1'])
  })
})

describe('getMatchingDeckIds', () => {
  const emptyConditions = {
    includedTagNames: [],
    excludedTagNames: [],
    untaggedOnly: false,
    searchQuery: '',
  }

  it('一致あり・0件除外・全件一致維持を判定する', () => {
    const notes: Note[] = [
      makeNote('n1', '設計メモ', [tDesign, tUi]),
      makeNote('n2', '調査メモ', [tResearch]),
    ]
    const filtered = [notes[0]]
    const decks: Deck[] = [
      {
        id: 'd-match',
        name: 'UI',
        conditions: { ...emptyConditions, includedTagNames: ['UI'] },
      },
      {
        id: 'd-all',
        name: 'すべて',
        conditions: emptyConditions,
      },
      {
        id: 'd-empty',
        name: '運用',
        conditions: { ...emptyConditions, includedTagNames: ['運用'] },
      },
    ]

    const result = getMatchingDeckIds(filtered, notes, decks)
    expect([...result]).toEqual(['d-match', 'd-all'])
  })

  it('filteredNotes が空または decks が空なら空集合を返す', () => {
    const notes: Note[] = [makeNote('n1', '設計メモ', [tDesign])]
    const decks: Deck[] = [
      { id: 'd1', name: 'すべて', conditions: emptyConditions },
    ]
    expect(getMatchingDeckIds([], notes, decks).size).toBe(0)
    expect(getMatchingDeckIds(notes, notes, []).size).toBe(0)
  })

  it('ネスト Deck と循環参照 Deck を安全に評価する', () => {
    const notes: Note[] = [makeNote('n1', '設計メモ', [tDesign])]
    const decks: Deck[] = [
      {
        id: 'd-base',
        name: '設計',
        conditions: { ...emptyConditions, includedTagNames: ['設計'] },
      },
      {
        id: 'd-nested',
        name: '設計ネスト',
        conditions: { ...emptyConditions, includedDeckIds: ['d-base'] },
      },
      {
        id: 'd-cycle-a',
        name: '循環A',
        conditions: { ...emptyConditions, includedDeckIds: ['d-cycle-b'] },
      },
      {
        id: 'd-cycle-b',
        name: '循環B',
        conditions: { ...emptyConditions, includedDeckIds: ['d-cycle-a'] },
      },
    ]

    const result = getMatchingDeckIds(notes, notes, decks)
    expect([...result]).toEqual(['d-base', 'd-nested'])
  })

  it('連結条件の linkedNoteIds は絞り込み後ではなく全カード基準で算出する', () => {
    const parent: Note = {
      ...makeNote('parent', '親カード', [tResearch]),
      next_note_ids: ['child'],
    }
    const child: Note = makeNote('child', '子カード', [tDesign])
    const allNotes = [parent, child]
    // 絞り込み後は child 1 件だけだが、allNotes 上では parent から連結されている
    const filteredNotes = [child]
    const decks: Deck[] = [
      {
        id: 'd-chained',
        name: 'Chained',
        conditions: { ...emptyConditions, chainedOnly: true },
      },
      {
        id: 'd-unchained',
        name: 'Unchained',
        conditions: { ...emptyConditions, excludeChained: true },
      },
    ]

    const result = getMatchingDeckIds(filteredNotes, allNotes, decks)
    expect([...result]).toEqual(['d-chained'])
  })
})
