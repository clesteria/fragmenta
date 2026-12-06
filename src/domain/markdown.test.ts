import { describe, expect, it } from 'vitest'
import {
  parseMarkdownBlocks,
  parseMarkdownInlines,
  sanitizeMarkdownUrl,
} from './markdown'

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

describe('parseMarkdownBlocks', () => {
  it('段落・コードブロック・引用・1段リストを解析する', () => {
    const md = [
      '**太字**と段落',
      '',
      '```ts',
      'const x = 1',
      '```',
      '',
      '> 引用1行目',
      '> 引用2行目',
      '',
      '- 箇条書きA',
      '- 箇条書きB',
      '',
      '1. 番号付き1',
      '2. 番号付き2',
    ].join('\n')

    const blocks = parseMarkdownBlocks(md)
    expect(blocks).toEqual([
      {
        type: 'paragraph',
        inlines: [
          { type: 'strong', children: [{ type: 'text', text: '太字' }] },
          { type: 'text', text: 'と段落' },
        ],
      },
      { type: 'code_block', code: 'const x = 1', language: 'ts' },
      {
        type: 'blockquote',
        blocks: [
          {
            type: 'paragraph',
            inlines: [
              { type: 'text', text: '引用1行目' },
              { type: 'break' },
              { type: 'text', text: '引用2行目' },
            ],
          },
        ],
      },
      {
        type: 'list',
        ordered: false,
        items: [
          [{ type: 'text', text: '箇条書きA' }],
          [{ type: 'text', text: '箇条書きB' }],
        ],
      },
      {
        type: 'list',
        ordered: true,
        items: [
          [{ type: 'text', text: '番号付き1' }],
          [{ type: 'text', text: '番号付き2' }],
        ],
      },
    ])
  })

  it('見出しやテーブル等の非対応書式・生 HTML はプレーンテキスト段落として扱う', () => {
    const md = [
      '# 見出し記法',
      '',
      '<script>alert(1)</script>',
      '',
      '| a | b |',
      '|---|---|',
    ].join('\n')

    const blocks = parseMarkdownBlocks(md)
    expect(blocks).toEqual([
      { type: 'paragraph', inlines: [{ type: 'text', text: '# 見出し記法' }] },
      {
        type: 'paragraph',
        inlines: [{ type: 'text', text: '<script>alert(1)</script>' }],
      },
      {
        type: 'paragraph',
        inlines: [
          { type: 'text', text: '| a | b |' },
          { type: 'break' },
          { type: 'text', text: '|---|---|' },
        ],
      },
    ])
  })

  it('ネストされた箇条書きも 1 段のフラットリストとして扱う', () => {
    const md = '- 親項目\n  - 子項目'
    const blocks = parseMarkdownBlocks(md)
    expect(blocks).toEqual([
      {
        type: 'list',
        ordered: false,
        items: [
          [{ type: 'text', text: '親項目' }],
          [{ type: 'text', text: '子項目' }],
        ],
      },
    ])
  })
})

describe('parseMarkdownInlines', () => {
  it('太字・斜体・取り消し線・インラインコード・リンク・裸 URL を解析する', () => {
    const nodes = parseMarkdownInlines(
      '**bold** *em* ~~del~~ `code` [link](https://example.com) 参照 https://example.org/a.',
    )
    expect(nodes).toEqual([
      { type: 'strong', children: [{ type: 'text', text: 'bold' }] },
      { type: 'text', text: ' ' },
      { type: 'em', children: [{ type: 'text', text: 'em' }] },
      { type: 'text', text: ' ' },
      { type: 'del', children: [{ type: 'text', text: 'del' }] },
      { type: 'text', text: ' ' },
      { type: 'code', text: 'code' },
      { type: 'text', text: ' ' },
      {
        type: 'link',
        href: 'https://example.com',
        children: [{ type: 'text', text: 'link' }],
      },
      { type: 'text', text: ' 参照 ' },
      {
        type: 'link',
        href: 'https://example.org/a',
        children: [{ type: 'text', text: 'https://example.org/a' }],
      },
      { type: 'text', text: '.' },
    ])
  })

  it('javascript: スキームのリンクはリンク化せずテキストに無害化する', () => {
    const nodes = parseMarkdownInlines('[危険](javascript:alert(1))')
    expect(nodes).toEqual([{ type: 'text', text: '危険' }])
  })

  it('エスケープ文字と識別子内のアンダースコアを保護する', () => {
    const nodes = parseMarkdownInlines('\\*literal\\* foo_bar_baz')
    expect(nodes).toEqual([{ type: 'text', text: '*literal* foo_bar_baz' }])
  })
})
