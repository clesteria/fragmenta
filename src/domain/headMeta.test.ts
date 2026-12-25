import { describe, expect, it } from 'vitest'
import {
  buildFaviconAttrs,
  DEFAULT_APP_TITLE,
  DEFAULT_FAVICON_URL,
  DEMO_TITLE_PREFIX,
  escapeHtml,
  isDemoBuildFlag,
  replaceTitleTag,
  resolveAppTitle,
  resolveFaviconHref,
} from './headMeta'

describe('headMeta', () => {
  it('isDemoBuildFlag は厳密に true 文字列のときのみ true を返す', () => {
    expect(isDemoBuildFlag('true')).toBe(true)
    expect(isDemoBuildFlag('false')).toBe(false)
    expect(isDemoBuildFlag('')).toBe(false)
    expect(isDemoBuildFlag('TRUE')).toBe(false)
    expect(isDemoBuildFlag(undefined)).toBe(false)
  })

  it('resolveAppTitle は未設定・空白のみの場合に既定値を返す', () => {
    expect(resolveAppTitle()).toBe(DEFAULT_APP_TITLE)
    expect(resolveAppTitle('')).toBe(DEFAULT_APP_TITLE)
    expect(resolveAppTitle('   ')).toBe(DEFAULT_APP_TITLE)
    expect(resolveAppTitle(' My Notes ')).toBe('My Notes')
  })

  it('resolveAppTitle はデモビルド時に [DEMO] プレフィックスを重複なく付与する', () => {
    expect(resolveAppTitle(undefined, true)).toBe(
      `${DEMO_TITLE_PREFIX}${DEFAULT_APP_TITLE}`,
    )
    expect(resolveAppTitle('My Notes', true)).toBe('[DEMO] My Notes')
    expect(resolveAppTitle('[DEMO] My Notes', true)).toBe('[DEMO] My Notes')
    expect(resolveAppTitle('[demo] My Notes', true)).toBe('[demo] My Notes')
    expect(resolveAppTitle('My Notes', false)).toBe('My Notes')
  })

  it('resolveFaviconHref は未設定・空白のみの場合に既定値を返す', () => {
    expect(resolveFaviconHref()).toBe(DEFAULT_FAVICON_URL)
    expect(resolveFaviconHref('')).toBe(DEFAULT_FAVICON_URL)
    expect(resolveFaviconHref('  ')).toBe(DEFAULT_FAVICON_URL)
    expect(resolveFaviconHref(' https://example.com/icon.png ')).toBe(
      'https://example.com/icon.png',
    )
  })

  it('buildFaviconAttrs は SVG のときのみ type=image/svg+xml を付与する', () => {
    expect(buildFaviconAttrs('./favicon.svg')).toEqual({
      rel: 'icon',
      type: 'image/svg+xml',
      href: './favicon.svg',
    })
    expect(buildFaviconAttrs('https://example.com/logo.SVG?v=2')).toEqual({
      rel: 'icon',
      type: 'image/svg+xml',
      href: 'https://example.com/logo.SVG?v=2',
    })
    expect(buildFaviconAttrs('data:image/svg+xml,<svg></svg>')).toEqual({
      rel: 'icon',
      type: 'image/svg+xml',
      href: 'data:image/svg+xml,<svg></svg>',
    })
    expect(buildFaviconAttrs('https://example.com/favicon.png')).toEqual({
      rel: 'icon',
      href: 'https://example.com/favicon.png',
    })
  })

  it('escapeHtml と replaceTitleTag は特殊文字をエスケープして title を置換する', () => {
    expect(escapeHtml('<Notes & "Memo">')).toBe(
      '&lt;Notes &amp; &quot;Memo&quot;&gt;',
    )
    const html =
      '<html><head><title>fragmenta</title></head><body></body></html>'
    expect(replaceTitleTag(html, 'Team <Notes> & Memo')).toBe(
      '<html><head><title>Team &lt;Notes&gt; &amp; Memo</title></head><body></body></html>',
    )
  })
})
