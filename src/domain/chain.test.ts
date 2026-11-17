import { describe, expect, it } from 'vitest'
import {
  buildNoteChains,
  getExcludedNextNoteIds,
  wouldCreateCycle,
} from './chain'
import type { Note } from '../types'

const makeNote = (
  id: string,
  options: {
    next_note_id?: string | null
    is_pinned?: boolean
    updated_at?: string
  } = {},
): Note => ({
  id,
  user_id: 'u1',
  next_note_id: options.next_note_id ?? null,
  title: id,
  content: '',
  color: 'default',
  is_pinned: options.is_pinned ?? false,
  created_at: '2026-11-17T00:00:00Z',
  updated_at: options.updated_at ?? '2026-11-17T00:00:00Z',
  tags: [],
})

describe('buildNoteChains', () => {
  it('next_note_id に従ってチェーンを構築する', () => {
    const n1 = makeNote('n1', { next_note_id: 'n2', updated_at: '2026-11-17T01:00:00Z' })
    const n2 = makeNote('n2', { next_note_id: 'n3', updated_at: '2026-11-17T02:00:00Z' })
    const n3 = makeNote('n3', { updated_at: '2026-11-17T03:00:00Z' })
    const solo = makeNote('solo', { updated_at: '2026-11-17T04:00:00Z' })

    const chains = buildNoteChains([n3, n1, solo, n2])
    expect(chains.map((c) => c.map((n) => n.id))).toEqual([
      ['solo'],
      ['n1', 'n2', 'n3'],
    ])
  })

  it('絞り込みで先頭が除外された場合、2枚目以降を起点とした部分チェーンを構築する', () => {
    // n1 は絞り込みで落ちたと想定し、n2 と n3 のみ渡す
    const n2 = makeNote('n2', { next_note_id: 'n3' })
    const n3 = makeNote('n3')

    const chains = buildNoteChains([n2, n3])
    expect(chains.map((c) => c.map((n) => n.id))).toEqual([['n2', 'n3']])
  })

  it('循環参照があっても無限ループせず打ち切る', () => {
    const n1 = makeNote('n1', { next_note_id: 'n2' })
    const n2 = makeNote('n2', { next_note_id: 'n1' })

    const chains = buildNoteChains([n1, n2])
    expect(chains.length).toBe(1)
    expect(chains[0].map((n) => n.id)).toEqual(['n1', 'n2'])
  })

  it('ピン留め付箋を含むチェーンを優先して並べる', () => {
    const normal = makeNote('normal', { updated_at: '2026-11-17T10:00:00Z' })
    const pinnedHead = makeNote('p1', {
      next_note_id: 'p2',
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
  it('自身および上流の先祖付箋をすべて除外対象として返す', () => {
    // n1 -> n2 -> n3 -> n4, other は独立
    const n1 = makeNote('n1', { next_note_id: 'n2' })
    const n2 = makeNote('n2', { next_note_id: 'n3' })
    const n3 = makeNote('n3', { next_note_id: 'n4' })
    const n4 = makeNote('n4')
    const other = makeNote('other')
    const notes = [n1, n2, n3, n4, other]

    const excludedForN3 = getExcludedNextNoteIds('n3', notes)
    expect(excludedForN3).toEqual(new Set(['n3', 'n2', 'n1']))
    expect(excludedForN3.has('n4')).toBe(false)
    expect(excludedForN3.has('other')).toBe(false)

    expect(wouldCreateCycle('n3', 'n1', notes)).toBe(true)
    expect(wouldCreateCycle('n3', 'n2', notes)).toBe(true)
    expect(wouldCreateCycle('n3', 'n3', notes)).toBe(true)
    expect(wouldCreateCycle('n3', 'n4', notes)).toBe(false)
    expect(wouldCreateCycle('n3', 'other', notes)).toBe(false)
    expect(wouldCreateCycle('n3', null, notes)).toBe(false)
  })

  it('既存の閉路がある場合でも無限ループせず先祖を収集できる', () => {
    const n1 = makeNote('n1', { next_note_id: 'n2' })
    const n2 = makeNote('n2', { next_note_id: 'n1' })

    const excluded = getExcludedNextNoteIds('n2', [n1, n2])
    expect(excluded).toEqual(new Set(['n2', 'n1']))
  })
})
