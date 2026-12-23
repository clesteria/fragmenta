import { describe, expect, it } from 'vitest'
import {
  buildNoteChains,
  collectLinkedNoteIds,
  deleteNotesAndCleanLinks,
  getExcludedNextNoteIds,
  relinkNotesOnDelete,
  splitAndSortNoteChains,
  wouldCreateCycle,
} from './chain'
import type { Note } from '../types'

const makeNote = (
  id: string,
  options: {
    next_note_ids?: string[]
    is_pinned?: boolean
    updated_at?: string
  } = {},
): Note => ({
  id,
  user_id: 'u1',
  next_note_ids: options.next_note_ids ?? [],
  content: id,
  color: 'default',
  is_pinned: options.is_pinned ?? false,
  created_at: '2026-11-17T00:00:00Z',
  updated_at: options.updated_at ?? '2026-11-17T00:00:00Z',
  tags: [],
})

describe('buildNoteChains (DAG)', () => {
  it('next_note_ids に従って分岐を含む連結群を構築し、ヘッドを先頭にする', () => {
    // n1 -> [n2, n3], n2 -> [n4]
    const n1 = makeNote('n1', {
      next_note_ids: ['n2', 'n3'],
      updated_at: '2026-11-17T01:00:00Z',
    })
    const n2 = makeNote('n2', {
      next_note_ids: ['n4'],
      updated_at: '2026-11-17T02:00:00Z',
    })
    const n3 = makeNote('n3', { updated_at: '2026-11-17T02:30:00Z' })
    const n4 = makeNote('n4', { updated_at: '2026-11-17T03:00:00Z' })
    const solo = makeNote('solo', { updated_at: '2026-11-17T04:00:00Z' })

    const chains = buildNoteChains([n4, n3, n1, solo, n2])
    expect(chains.map((c) => c.map((n) => n.id))).toEqual([
      ['solo'],
      ['n1', 'n2', 'n3', 'n4'],
    ])
  })

  it('絞り込みで親が除外された場合、残った子ノートがヘッドとして表示される', () => {
    const n2 = makeNote('n2', { next_note_ids: ['n3'] })
    const n3 = makeNote('n3')

    const chains = buildNoteChains([n2, n3])
    expect(chains.map((c) => c.map((n) => n.id))).toEqual([['n2', 'n3']])
  })

  it('循環参照があっても無限ループせず打ち切る', () => {
    const n1 = makeNote('n1', { next_note_ids: ['n2'] })
    const n2 = makeNote('n2', { next_note_ids: ['n1'] })

    const chains = buildNoteChains([n1, n2])
    expect(chains.length).toBe(1)
    expect(chains[0].map((n) => n.id)).toEqual(['n1', 'n2'])
  })

  it('ピン留め付箋を含む連結群を優先して並べる', () => {
    const normal = makeNote('normal', { updated_at: '2026-11-17T10:00:00Z' })
    const pinnedHead = makeNote('p1', {
      next_note_ids: ['p2'],
      updated_at: '2026-11-17T01:00:00Z',
    })
    const pinnedTail = makeNote('p2', {
      is_pinned: true,
      updated_at: '2026-11-17T02:00:00Z',
    })

    const chains = buildNoteChains([normal, pinnedHead, pinnedTail])
    expect(chains.map((c) => c.map((n) => n.id))).toEqual([
      ['p1', 'p2'],
      ['normal'],
    ])
  })
})

describe('getExcludedNextNoteIds / wouldCreateCycle', () => {
  it('自身および上流の全先祖（合流を含む）を除外対象として返す', () => {
    // n1 -> n3, n2 -> n3 -> n4, other は独立
    const n1 = makeNote('n1', { next_note_ids: ['n3'] })
    const n2 = makeNote('n2', { next_note_ids: ['n3'] })
    const n3 = makeNote('n3', { next_note_ids: ['n4'] })
    const n4 = makeNote('n4')
    const other = makeNote('other')
    const notes = [n1, n2, n3, n4, other]

    const excludedForN3 = getExcludedNextNoteIds('n3', notes)
    expect(excludedForN3).toEqual(new Set(['n3', 'n1', 'n2']))

    expect(wouldCreateCycle('n3', ['n1'], notes)).toBe(true)
    expect(wouldCreateCycle('n3', ['n4', 'n2'], notes)).toBe(true)
    expect(wouldCreateCycle('n3', ['n3'], notes)).toBe(true)
    expect(wouldCreateCycle('n3', ['n4', 'other'], notes)).toBe(false)
    expect(wouldCreateCycle('n3', [], notes)).toBe(false)
  })
})

describe('relinkNotesOnDelete', () => {
  it('中間付箋削除時に親の next_note_ids へ子のリンクを重複なくマージ引き継ぎする', () => {
    const a = makeNote('a', { next_note_ids: ['b', 'c'] })
    const b = makeNote('b', { next_note_ids: ['c', 'd'] })
    const c = makeNote('c')
    const d = makeNote('d')

    const result = relinkNotesOnDelete(
      [a, b, c, d],
      'b',
      '2026-11-19T00:00:00Z',
    )
    expect(result.map((n) => n.id)).toEqual(['a', 'c', 'd'])
    expect(result.find((n) => n.id === 'a')?.next_note_ids).toEqual(['c', 'd'])
  })

  it('deleteNotesAndCleanLinks で一括削除時に残存ノートの next_note_ids から削除IDを除去する', () => {
    const notes = [
      makeNote('a', { next_note_ids: ['b', 'c'] }),
      makeNote('b', { next_note_ids: ['d'] }),
      makeNote('c', { next_note_ids: [] }),
      makeNote('d', { next_note_ids: ['b'] }),
    ]
    const result = deleteNotesAndCleanLinks(
      notes,
      ['b', 'c'],
      '2026-11-22T00:00:00Z',
    )
    expect(result.map((n) => n.id)).toEqual(['a', 'd'])
    expect(result.find((n) => n.id === 'a')?.next_note_ids).toEqual([])
    expect(result.find((n) => n.id === 'd')?.next_note_ids).toEqual([])
  })

  it('splitAndSortNoteChains で custom 時はピン留め先頭固定を行わず単一の sort_order 順にし、日時順ではピン留め群を先頭へ配置する', () => {
    const p1 = {
      ...makeNote('p1', {
        is_pinned: true,
        updated_at: '2026-11-01T00:00:00Z',
      }),
      created_at: '2026-11-10T00:00:00Z',
      sort_order: 2,
    }
    const p2 = {
      ...makeNote('p2', {
        is_pinned: true,
        updated_at: '2026-11-05T00:00:00Z',
      }),
      created_at: '2026-11-02T00:00:00Z',
      // 旧 pinned_sort_order のみ保持し sort_order 未設定のカードは末尾（更新日時降順）
      pinned_sort_order: 0,
    }
    const p3 = {
      ...makeNote('p3', {
        is_pinned: true,
        updated_at: '2026-11-09T00:00:00Z',
      }),
      created_at: '2026-11-01T00:00:00Z',
    }
    const n1 = {
      ...makeNote('n1', { updated_at: '2026-11-01T00:00:00Z' }),
      created_at: '2026-11-20T00:00:00Z',
      sort_order: 1,
    }
    const n2 = {
      ...makeNote('n2', { updated_at: '2026-11-08T00:00:00Z' }),
      created_at: '2026-11-03T00:00:00Z',
      sort_order: 0,
    }
    const n3 = {
      ...makeNote('n3', { updated_at: '2026-11-12T00:00:00Z' }),
      created_at: '2026-11-04T00:00:00Z',
    }

    const customSorted = splitAndSortNoteChains([p1, p2, p3, n1, n2, n3], {
      sortBy: 'custom',
    })
    expect(customSorted.pinnedChains).toEqual([])
    expect(customSorted.normalChains.map((c) => c[0].id)).toEqual([
      'n2',
      'n1',
      'p1',
      'n3',
      'p3',
      'p2',
    ])

    const createdDesc = splitAndSortNoteChains([p1, p2, n1, n2, n3], {
      sortBy: 'created_at_desc',
    })
    expect(createdDesc.pinnedChains.map((c) => c[0].id)).toEqual(['p1', 'p2'])
    expect(createdDesc.normalChains.map((c) => c[0].id)).toEqual([
      'n1',
      'n3',
      'n2',
    ])

    const ascSorted = splitAndSortNoteChains([p1, p2, n1, n2, n3], {
      sortBy: 'updated_at_asc',
    })
    expect(ascSorted.pinnedChains.map((c) => c[0].id)).toEqual(['p1', 'p2'])
    expect(ascSorted.normalChains.map((c) => c[0].id)).toEqual([
      'n1',
      'n2',
      'n3',
    ])
  })

  it('splitAndSortNoteChains は bundleChains=false で全付箋を個別展開し、各付箋のピン状態で分割・ソートする', () => {
    const parent = makeNote('parent', {
      is_pinned: false,
      next_note_ids: ['child'],
      updated_at: '2026-01-01T00:00:00.000Z',
    })
    const child = makeNote('child', {
      is_pinned: true,
      updated_at: '2026-01-03T00:00:00.000Z',
    })
    const standalone = makeNote('standalone', {
      is_pinned: false,
      updated_at: '2026-01-02T00:00:00.000Z',
    })

    const flat = splitAndSortNoteChains([parent, child, standalone], {
      bundleChains: false,
      sortBy: 'updated_at_desc',
    })

    expect(flat.pinnedChains.map((c) => c.map((n) => n.id))).toEqual([
      ['child'],
    ])
    expect(flat.normalChains.map((c) => c.map((n) => n.id))).toEqual([
      ['standalone'],
      ['parent'],
    ])

    const linked = collectLinkedNoteIds([parent, child, standalone])
    expect(linked.has('parent')).toBe(true)
    expect(linked.has('child')).toBe(true)
    expect(linked.has('standalone')).toBe(false)
  })

  it('splitAndSortNoteChains は custom 時に sort_order 未設定かつ updated_at 同一でも is_pinned で順序を変えない', () => {
    const sameUpdated = '2026-12-22T09:00:00.000Z'
    const a = makeNote('a', { is_pinned: false, updated_at: sameUpdated })
    const b = makeNote('b', { is_pinned: false, updated_at: sameUpdated })
    const c = makeNote('c', { is_pinned: true, updated_at: sameUpdated })
    const d = makeNote('d', { is_pinned: false, updated_at: sameUpdated })

    const customSorted = splitAndSortNoteChains([a, b, c, d], {
      sortBy: 'custom',
      bundleChains: true,
    })

    expect(customSorted.pinnedChains).toEqual([])
    expect(customSorted.normalChains.map((ch) => ch[0].id)).toEqual([
      'a',
      'b',
      'c',
      'd',
    ])
  })
})
