import { describe, expect, it } from 'vitest'
import { buildNoteChains } from './chain'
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
