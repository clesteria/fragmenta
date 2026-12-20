import { describe, expect, it } from 'vitest'
import { extractTagFacets, filterNotes } from './facet'
import type { Note, Tag } from '../types'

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
    const facets = extractTagFacets(notes, ['t1'], [], ['t3'])
    expect(facets.map((f) => ({ name: f.tag.name, count: f.count }))).toEqual([
      { name: 'UI', count: 2 },
      { name: '運用', count: 1 },
    ])
  })

  it('ピン留め済みタグを最上部に優先表示し、sort_order 昇順で並べる', () => {
    const facets = extractTagFacets(
      notes,
      ['t1'],
      [
        { name: '調査', is_pinned: true, sort_order: 0 },
        { name: '運用', is_pinned: true, sort_order: 1 },
      ],
    )
    expect(
      facets.map((f) => ({
        name: f.tag.name,
        isPinned: f.isPinned,
        sortOrder: f.sortOrder,
      })),
    ).toEqual([
      { name: '調査', isPinned: true, sortOrder: 0 },
      { name: '運用', isPinned: true, sortOrder: 1 },
      { name: 'UI', isPinned: false, sortOrder: undefined },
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
