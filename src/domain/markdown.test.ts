import { describe, expect, it } from 'vitest'
import { sanitizeMarkdownUrl } from './markdown'

describe('sanitizeMarkdownUrl', () => {
  it('安全なスキームと相対パスを許可する', () => {
    expect(sanitizeMarkdownUrl('https://example.com/path')).toBe(
      'https://example.com/path',
    )
    expect(sanitizeMarkdownUrl('http://localhost:5173/')).toBe(
      'http://localhost:5173/',
    )
    expect(sanitizeMarkdownUrl('mailto:user@example.com')).toBe(
      'mailto:user@example.com',
    )
    expect(sanitizeMarkdownUrl('./images/sample.webp')).toBe(
      './images/sample.webp',
    )
    expect(sanitizeMarkdownUrl('#section')).toBe('#section')
  })

  it('javascript: や data: などの危険なスキームを無害化する', () => {
    expect(sanitizeMarkdownUrl('javascript:alert(1)')).toBe('')
    expect(sanitizeMarkdownUrl('  JaVaScRiPt:alert(1)')).toBe('')
    expect(sanitizeMarkdownUrl('java\tscript:alert(1)')).toBe('')
    expect(
      sanitizeMarkdownUrl('data:text/html,<script>alert(1)</script>'),
    ).toBe('')
    expect(sanitizeMarkdownUrl('vbscript:msgbox(1)')).toBe('')
  })
})
