import { describe, expect, it } from 'vitest'
import {
  buildNotePermalinkUrl,
  hasNotePermalinkParams,
  parseNotePermalinkSearch,
  stripNotePermalinkSearch,
} from './permalink'

describe('permalink', () => {
  it('parseNotePermalinkSearch は ws と note が揃っている場合のみ解析結果を返す', () => {
    expect(parseNotePermalinkSearch('?ws=ws-1&note=note-uuid-1')).toEqual({
      workspaceId: 'ws-1',
      noteId: 'note-uuid-1',
    })
    expect(parseNotePermalinkSearch('?ws=ws-1')).toBeNull()
    expect(parseNotePermalinkSearch('?note=note-uuid-1')).toBeNull()
    expect(parseNotePermalinkSearch('?ws=&note=note-uuid-1')).toBeNull()
    expect(parseNotePermalinkSearch('')).toBeNull()
  })

  it('hasNotePermalinkParams は片方のみの指定も検知できる', () => {
    expect(hasNotePermalinkParams('?ws=ws-1')).toBe(true)
    expect(hasNotePermalinkParams('?note=note-uuid-1')).toBe(true)
    expect(hasNotePermalinkParams('?foo=bar')).toBe(false)
  })

  it('buildNotePermalinkUrl は OAuth 一時パラメータを除去して ws と note を設定する', () => {
    const built = buildNotePermalinkUrl(
      'https://example.com/app/?code=abc&state=xyz&keep=1#section',
      { workspaceId: 'default', noteId: 'uuid-123' },
    )
    const parsed = new URL(built)
    expect(parsed.origin).toBe('https://example.com')
    expect(parsed.pathname).toBe('/app/')
    expect(parsed.searchParams.get('code')).toBeNull()
    expect(parsed.searchParams.get('state')).toBeNull()
    expect(parsed.searchParams.get('keep')).toBe('1')
    expect(parsed.searchParams.get('ws')).toBe('default')
    expect(parsed.searchParams.get('note')).toBe('uuid-123')
    expect(parsed.hash).toBe('#section')
  })

  it('stripNotePermalinkSearch は ws と note のみを除去して他クエリとハッシュを保持する', () => {
    expect(
      stripNotePermalinkSearch(
        'https://example.com/app/?ws=default&note=uuid-123&keep=1#top',
      ),
    ).toBe('/app/?keep=1#top')
    expect(
      stripNotePermalinkSearch(
        'https://example.com/app/?ws=default&note=uuid-123',
      ),
    ).toBe('/app/')
    expect(
      stripNotePermalinkSearch('https://example.com/app/?keep=1'),
    ).toBeNull()
  })

  it('workspacesEnabled=false の場合は ws を省略・無視して note のみで動作する', () => {
    expect(
      hasNotePermalinkParams('?ws=ws-1', { workspacesEnabled: false }),
    ).toBe(false)
    expect(
      hasNotePermalinkParams('?note=note-uuid-1', { workspacesEnabled: false }),
    ).toBe(true)

    expect(
      parseNotePermalinkSearch('?note=note-uuid-1', {
        workspacesEnabled: false,
      }),
    ).toEqual({
      noteId: 'note-uuid-1',
    })
    expect(
      parseNotePermalinkSearch('?ws=ws-1&note=note-uuid-1', {
        workspacesEnabled: false,
      }),
    ).toEqual({
      noteId: 'note-uuid-1',
    })
    expect(
      parseNotePermalinkSearch('?ws=ws-1', { workspacesEnabled: false }),
    ).toBeNull()

    const built = buildNotePermalinkUrl(
      'https://example.com/app/?ws=old-ws&code=abc&keep=1',
      { workspaceId: 'pub-ws', noteId: 'uuid-999' },
      { workspacesEnabled: false },
    )
    const parsed = new URL(built)
    expect(parsed.searchParams.get('ws')).toBeNull()
    expect(parsed.searchParams.get('code')).toBeNull()
    expect(parsed.searchParams.get('keep')).toBe('1')
    expect(parsed.searchParams.get('note')).toBe('uuid-999')
  })
})
