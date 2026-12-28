import { describe, expect, it } from 'vitest'
import {
  isValidIsoDateString,
  normalizeNoteColor,
  normalizeNoteTagNames,
  rescueStoredNotes,
  resolveRescuedNoteDates,
  sanitizeNoteGraphLinks,
  validateAndNormalizeImportedNotes,
} from './noteIntegrity'

describe('noteIntegrity domain', () => {
  it('normalizeNoteColor は null と有効色を維持し、不正色を既定色 default へフォールバックする', () => {
    expect(normalizeNoteColor(null)).toEqual({ color: null, repaired: false })
    expect(normalizeNoteColor(undefined)).toEqual({
      color: null,
      repaired: false,
    })
    expect(normalizeNoteColor('amber')).toEqual({
      color: 'amber',
      repaired: false,
    })
    expect(normalizeNoteColor('neon-pink')).toEqual({
      color: 'default',
      repaired: true,
    })
    expect(normalizeNoteColor(123)).toEqual({
      color: 'default',
      repaired: true,
    })
  })

  it('isValidIsoDateString と resolveRescuedNoteDates は片方有効時の引き継ぎと両方不正時の現在時刻フォールバックを行う', () => {
    expect(isValidIsoDateString('2026-12-01T10:00:00.000Z')).toBe(true)
    expect(isValidIsoDateString('invalid-date')).toBe(false)
    expect(isValidIsoDateString('')).toBe(false)

    expect(
      resolveRescuedNoteDates(
        '2026-12-01T10:00:00.000Z',
        '2026-12-02T10:00:00.000Z',
        '2026-12-06T00:00:00.000Z',
      ),
    ).toEqual({
      created_at: '2026-12-01T10:00:00.000Z',
      updated_at: '2026-12-02T10:00:00.000Z',
      repaired: false,
    })

    // updated_at が不正 → created_at を引き継ぐ
    expect(
      resolveRescuedNoteDates(
        '2026-12-01T10:00:00.000Z',
        'broken',
        '2026-12-06T00:00:00.000Z',
      ),
    ).toEqual({
      created_at: '2026-12-01T10:00:00.000Z',
      updated_at: '2026-12-01T10:00:00.000Z',
      repaired: true,
    })

    // created_at が不正 → updated_at を引き継ぐ
    expect(
      resolveRescuedNoteDates(
        null,
        '2026-12-02T10:00:00.000Z',
        '2026-12-06T00:00:00.000Z',
      ),
    ).toEqual({
      created_at: '2026-12-02T10:00:00.000Z',
      updated_at: '2026-12-02T10:00:00.000Z',
      repaired: true,
    })

    // 両方不正 → fallbackNow を設定
    expect(
      resolveRescuedNoteDates('bad-1', 'bad-2', '2026-12-06T00:00:00.000Z'),
    ).toEqual({
      created_at: '2026-12-06T00:00:00.000Z',
      updated_at: '2026-12-06T00:00:00.000Z',
      repaired: true,
    })
  })

  it('normalizeNoteTagNames は不正要素・空白を除去し大小文字無視で重複排除する', () => {
    expect(
      normalizeNoteTagNames(['  React ', '', 123, null, 'react', 'TypeScript']),
    ).toEqual(['React', 'TypeScript'])
    expect(normalizeNoteTagNames('not-an-array')).toEqual([])
  })

  it('sanitizeNoteGraphLinks は存在しない ID・自己参照・循環参照を除去し件数を返す', () => {
    const result = sanitizeNoteGraphLinks([
      { id: 'a', next_note_ids: ['a', 'b', 'missing'] },
      { id: 'b', next_note_ids: ['c'] },
      { id: 'c', next_note_ids: ['a'] },
    ])

    expect(result.removedSelfRefCount).toBe(1)
    expect(result.removedMissingCount).toBe(1)
    expect(result.removedCycleCount).toBe(1)
    expect(result.notes).toEqual([
      { id: 'a', next_note_ids: ['b'] },
      { id: 'b', next_note_ids: ['c'] },
      { id: 'c', next_note_ids: [] },
    ])
  })

  it('validateAndNormalizeImportedNotes は不正色フォールバック・存在しないリンク/タグ削除を行い、自己参照・循環参照・不正日付をエラー拒否する', () => {
    const normalized = validateAndNormalizeImportedNotes([
      {
        id: 'n1',
        content: 'メモ1',
        color: 'unknown-color',
        next_note_ids: ['n2', 'non-existent'],
        tags: ['設計', '', 42 as unknown as string, '設計'],
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T01:00:00Z',
      },
      {
        id: 'n2',
        content: 'メモ2',
        color: 'blue',
        next_note_ids: [],
        tags: [],
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T01:00:00Z',
      },
    ])

    expect(normalized[0].color).toBe('default')
    expect(normalized[0].next_note_ids).toEqual(['n2'])
    expect(normalized[0].tags).toEqual(['設計'])

    expect(() =>
      validateAndNormalizeImportedNotes([
        {
          id: 'n1',
          next_note_ids: ['n1'],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T01:00:00Z',
        },
      ]),
    ).toThrow(/self-reference or circular reference/)

    expect(() =>
      validateAndNormalizeImportedNotes([
        {
          id: 'n1',
          next_note_ids: ['n2'],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T01:00:00Z',
        },
        {
          id: 'n2',
          next_note_ids: ['n1'],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T01:00:00Z',
        },
      ]),
    ).toThrow(/self-reference or circular reference/)

    expect(() =>
      validateAndNormalizeImportedNotes([
        {
          id: 'n1',
          next_note_ids: [],
          created_at: 'invalid-date',
          updated_at: '2026-12-01T01:00:00Z',
        },
      ]),
    ).toThrow(/created_at/)
  })

  it('rescueStoredNotes は既存読込時の不正レコード・循環参照・不正日付を救済し警告を返す', () => {
    const rescued = rescueStoredNotes(
      [
        null,
        { id: '', content: '空ID' },
        {
          id: 'n1',
          color: 'bad-color',
          next_note_ids: ['n1', 'n2', 'ghost'],
          tags: ['Alpha', '', null],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: 'not-a-date',
        },
        {
          id: 'n2',
          color: 'green',
          next_note_ids: ['n1'],
          tags: [],
          created_at: 'broken',
          updated_at: 'also-broken',
        },
      ],
      { now: '2026-12-06T12:00:00.000Z', mode: 'exported' },
    )

    expect(rescued.repaired).toBe(true)
    expect(rescued.notes).toHaveLength(2)
    expect(rescued.notes[0]).toMatchObject({
      id: 'n1',
      color: 'default',
      next_note_ids: ['n2'],
      tags: ['Alpha'],
      created_at: '2026-12-01T00:00:00Z',
      updated_at: '2026-12-01T00:00:00Z',
    })
    expect(rescued.notes[1]).toMatchObject({
      id: 'n2',
      color: 'green',
      next_note_ids: [],
      created_at: '2026-12-06T12:00:00.000Z',
      updated_at: '2026-12-06T12:00:00.000Z',
    })
    expect(rescued.warnings).toHaveLength(2)
  })

  it('旧 pinned_sort_order を含むデータもエラーにせずそのまま読み込める', () => {
    const result = rescueStoredNotes(
      [
        {
          id: 'legacy-pinned',
          user_id: 'u1',
          next_note_ids: [],
          content: 'legacy pinned card',
          color: 'default',
          is_pinned: true,
          pinned_sort_order: 2,
          sort_order: 5,
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
          tags: [],
        },
      ],
      { now: '2026-12-06T12:00:00.000Z', mode: 'exported' },
    )

    expect(result.repaired).toBe(false)
    expect(result.warnings).toHaveLength(0)
    expect(result.notes).toHaveLength(1)
    expect(result.notes[0].id).toBe('legacy-pinned')
    expect(result.notes[0].sort_order).toBe(5)
  })

  it('rescueStoredNotes は不正な image_id を除去して repaired = true と日英警告を返す', () => {
    const rawNotes = [
      {
        id: 'n-valid',
        image_id: 'img-ok_1.webp',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'n-traversal',
        image_id: '../secret',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'n-dot',
        image_id: '.hidden',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'n-slash',
        image_id: 'a/b',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'n-ctrl',
        image_id: 'img\x00bad',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'n-padded',
        image_id: ' img-1 ',
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
    ]

    const enResult = rescueStoredNotes(rawNotes, {
      now: '2026-12-06T12:00:00.000Z',
      locale: 'en',
    })
    expect(enResult.repaired).toBe(true)
    expect(enResult.notes[0].image_id).toBe('img-ok_1.webp')
    expect(enResult.notes[1].image_id).toBeUndefined()
    expect(enResult.notes[2].image_id).toBeUndefined()
    expect(enResult.notes[3].image_id).toBeUndefined()
    expect(enResult.notes[4].image_id).toBeUndefined()
    expect(enResult.notes[5].image_id).toBeUndefined()
    expect(enResult.warnings).toEqual([
      'Removed invalid image_id on 5 card(s)',
    ])

    const jaResult = rescueStoredNotes(rawNotes, {
      now: '2026-12-06T12:00:00.000Z',
      locale: 'ja',
    })
    expect(jaResult.warnings).toEqual([
      '不正な image_id を含む Card（5 件）の画像参照を自動除去しました',
    ])
  })
})
