import { describe, expect, it } from 'vitest'
import type { Note, NoteChain } from '../../types'
import {
  computeScrollTopWithMargin,
  distributeChainsToColumns,
  estimateChainHeight,
  getInitialVisibleCount,
  getLoadMoreChunkSize,
  getNextVisibleCount,
  sameStringArray,
  shouldPrefetchNextBatch,
} from './masonryLayout'

function createNote(id: string, overrides: Partial<Note> = {}): Note {
  return {
    id,
    user_id: 'user-1',
    next_note_ids: [],
    content: 'メモ',
    color: 'default',
    is_pinned: false,
    tags: [],
    sort_order: 0,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    ...overrides,
  }
}

function createChain(id: string, overrides: Partial<Note> = {}): NoteChain {
  return [createNote(id, overrides)]
}

describe('masonryLayout', () => {
  it('単一列（single モード）では順番通り 1 列に並べる', () => {
    const chains = [createChain('a'), createChain('b'), createChain('c')]
    const heights = new Map<string, number>([
      ['a', 500],
      ['b', 100],
      ['c', 100],
    ])

    const columns = distributeChainsToColumns(chains, 1, heights)
    expect(columns).toHaveLength(1)
    expect(columns[0].map((c) => c[0].id)).toEqual(['a', 'b', 'c'])
  })

  it('累積高さが最も低い列へ優先的に振り分ける', () => {
    // 2 列で a=300, b=100, c=100, d=100 の場合:
    // 1. a -> col0 (300)
    // 2. b -> col1 (100)
    // 3. c -> col1 (100 + 16 + 100 = 216 < 300)
    // 4. d -> col0 (col1 は 216 + 16 + 100 = 332 > 300 なので col1 に入るはず: 216 < 300)
    const chains = [
      createChain('a'),
      createChain('b'),
      createChain('c'),
      createChain('d'),
    ]
    const heights = new Map<string, number>([
      ['a', 300],
      ['b', 100],
      ['c', 100],
      ['d', 100],
    ])

    const columns = distributeChainsToColumns(chains, 2, heights, 16)
    expect(columns[0].map((c) => c[0].id)).toEqual(['a'])
    expect(columns[1].map((c) => c[0].id)).toEqual(['b', 'c', 'd'])
  })

  it('高さが同じ列が複数ある場合は左側の列を優先する', () => {
    const chains = [createChain('a'), createChain('b'), createChain('c')]
    const heights = new Map<string, number>([
      ['a', 100],
      ['b', 100],
      ['c', 100],
    ])

    const columns = distributeChainsToColumns(chains, 3, heights)
    expect(columns.map((col) => col.map((c) => c[0].id))).toEqual([
      ['a'],
      ['b'],
      ['c'],
    ])
  })

  it('未計測アイテムは概算高さにフォールバックして振り分ける', () => {
    const longText = Array.from({ length: 12 }, () => '長い本文の行').join('\n')
    const shortChain = createChain('short', { content: '短い' })
    const tallChain = createChain('tall', {
      content: longText,
      image_id: 'img-1',
    })
    const nextChain = createChain('next', { content: '次' })

    expect(estimateChainHeight(tallChain)).toBeGreaterThan(
      estimateChainHeight(shortChain),
    )

    // tall が col0、short が col1 に入り、3 件目 next はより低い col1 に入る
    const columns = distributeChainsToColumns(
      [tallChain, shortChain, nextChain],
      2,
      new Map(),
    )
    expect(columns[0].map((c) => c[0].id)).toEqual(['tall'])
    expect(columns[1].map((c) => c[0].id)).toEqual(['short', 'next'])
  })

  it('段階表示の初期件数と追加チャンク件数を列数に応じて算出する', () => {
    expect(getInitialVisibleCount(1)).toBe(24)
    expect(getInitialVisibleCount(3)).toBe(24)
    expect(getInitialVisibleCount(4)).toBe(32)

    expect(getLoadMoreChunkSize(1)).toBe(12)
    expect(getLoadMoreChunkSize(3)).toBe(12)
    expect(getLoadMoreChunkSize(4)).toBe(16)

    expect(getNextVisibleCount(24, 50, 3)).toBe(36)
    expect(getNextVisibleCount(36, 50, 3)).toBe(48)
    expect(getNextVisibleCount(48, 50, 3)).toBe(50)
    expect(getNextVisibleCount(10, 0, 3)).toBe(0)
  })

  it('描画済み通常グループ末尾付近へのカーソル到達で次バッチ先読みを判定する', () => {
    const visible = Array.from({ length: 24 }, (_, i) => createChain(`n-${i}`))

    // 先頭や中盤では先読み不要
    expect(shouldPrefetchNextBatch(visible, 50, 3, 'n-0')).toBe(false)
    expect(shouldPrefetchNextBatch(visible, 50, 3, 'n-16')).toBe(false)

    // 3列 × 2行 = 末尾から 6件以内（index 17〜23）に入ったら先読み
    expect(shouldPrefetchNextBatch(visible, 50, 3, 'n-17')).toBe(true)
    expect(shouldPrefetchNextBatch(visible, 50, 3, 'n-23')).toBe(true)

    // 全件描画済み・未フォーカス・存在しないIDでは false
    expect(shouldPrefetchNextBatch(visible, 24, 3, 'n-23')).toBe(false)
    expect(shouldPrefetchNextBatch(visible, 50, 3, null)).toBe(false)
    expect(shouldPrefetchNextBatch(visible, 50, 3, 'unknown')).toBe(false)
  })

  it('上下10%のマージンを保ったスクロール追従位置を算出し先頭末尾でクランプする', () => {
    // 安全帯 [100, 900] 内に収まっている場合はスクロール不要
    expect(computeScrollTopWithMargin(200, 120, 0, 1000, 500, 3000)).toBeNull()

    // 下側マージン超過（relativeBottom = 940 > 900 → +40）
    expect(computeScrollTopWithMargin(820, 120, 0, 1000, 500, 3000)).toBe(540)

    // 上側マージン超過（relativeTop = 40 < 100 → -60）
    expect(computeScrollTopWithMargin(40, 120, 0, 1000, 500, 3000)).toBe(440)

    // 先頭・末尾クランプ
    expect(computeScrollTopWithMargin(-30, 100, 0, 1000, 20, 3000)).toBe(0)
    expect(computeScrollTopWithMargin(880, 100, 0, 1000, 1950, 3000)).toBe(2000)

    // 巨大カード（safeHeight=800 を超える 900px）は上端基準にフォールバック
    expect(computeScrollTopWithMargin(120, 900, 0, 1000, 500, 3000)).toBeNull()
    expect(computeScrollTopWithMargin(950, 900, 0, 1000, 500, 3000)).toBe(1350)
  })

  it('sameStringArray は同じ長さかつ同順の文字列配列のみ true を返す', () => {
    expect(sameStringArray(undefined, ['a'])).toBe(false)
    expect(sameStringArray(['a'], ['a', 'b'])).toBe(false)
    expect(sameStringArray(['a', 'b'], ['b', 'a'])).toBe(false)
    expect(sameStringArray(['a', 'b'], ['a', 'b'])).toBe(true)
    expect(sameStringArray([], [])).toBe(true)
  })
})
