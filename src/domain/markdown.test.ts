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

  it('後置出典メタ行（URL・複数項目・テキストのみ、空行直前・EOF 直前）付きの引用を解析する', () => {
    const md = [
      '> 本文1',
      '> 本文2',
      '[https://example.com/book | 作品名 | 著者名]',
      '',
      '> URLのみ',
      '[https://example.com/only-url]',
      '',
      '> 著者と作品名のみ',
      '[作品名 | 著者名]',
      '',
      '> テキスト1項目',
      '[著者名のみ]',
    ].join('\n')

    const blocks = parseMarkdownBlocks(md)
    expect(blocks).toEqual([
      {
        type: 'blockquote',
        cite: 'https://example.com/book',
        caption: '作品名, 著者名',
        blocks: [
          {
            type: 'paragraph',
            inlines: [
              { type: 'text', text: '本文1' },
              { type: 'break' },
              { type: 'text', text: '本文2' },
            ],
          },
        ],
      },
      {
        type: 'blockquote',
        cite: 'https://example.com/only-url',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: 'URLのみ' }],
          },
        ],
      },
      {
        type: 'blockquote',
        caption: '作品名, 著者名',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: '著者と作品名のみ' }],
          },
        ],
      },
      {
        type: 'blockquote',
        caption: '著者名のみ',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: 'テキスト1項目' }],
          },
        ],
      },
    ])
  })

  it('出典メタ行の不正 URL を無害化し、直前が引用でない場合や次行が非空の場合は通常段落にする', () => {
    const md = [
      '> 不正スキームとテキスト',
      '[javascript:alert(1) | 残るテキスト]',
      '',
      '> 不正スキームのみ',
      '[javascript:alert(1)]',
      '',
      '[https://example.com | 出典]',
      '通常の段落',
      '',
      '> 引用本文',
      '[出典候補]',
      '次行が非空',
    ].join('\n')

    const blocks = parseMarkdownBlocks(md)
    expect(blocks).toEqual([
      {
        type: 'blockquote',
        caption: '残るテキスト',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: '不正スキームとテキスト' }],
          },
        ],
      },
      {
        type: 'blockquote',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: '不正スキームのみ' }],
          },
        ],
      },
      {
        type: 'paragraph',
        inlines: [
          { type: 'text', text: '[' },
          {
            type: 'link',
            href: 'https://example.com',
            children: [{ type: 'text', text: 'https://example.com' }],
          },
          { type: 'text', text: ' | 出典]' },
          { type: 'break' },
          { type: 'text', text: '通常の段落' },
        ],
      },
      {
        type: 'blockquote',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: '引用本文' }],
          },
        ],
      },
      {
        type: 'paragraph',
        inlines: [
          { type: 'text', text: '[出典候補]' },
          { type: 'break' },
          { type: 'text', text: '次行が非空' },
        ],
      },
    ])
  })

  it('出典キャプション内のインライン記法は解釈せずプレーンテキストとして扱う', () => {
    const md = ['> 本文', '[_著者名_]'].join('\n')
    const blocks = parseMarkdownBlocks(md)
    expect(blocks).toEqual([
      {
        type: 'blockquote',
        caption: '_著者名_',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: '本文' }],
          },
        ],
      },
    ])
  })

  it('出典メタ行は前後半角スペース付きのパイプでのみ分割し、空メタ行は通常段落として扱う', () => {
    const md = [
      '> パイプを含む作品名',
      '[A|B | 著者名]',
      '',
      '> 空メタ行の直前',
      '[]',
      '',
      '> 空白のみメタ行の直前',
      '[   ]',
    ].join('\n')

    const blocks = parseMarkdownBlocks(md)
    expect(blocks).toEqual([
      {
        type: 'blockquote',
        caption: 'A|B, 著者名',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: 'パイプを含む作品名' }],
          },
        ],
      },
      {
        type: 'blockquote',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: '空メタ行の直前' }],
          },
        ],
      },
      {
        type: 'paragraph',
        inlines: [{ type: 'text', text: '[]' }],
      },
      {
        type: 'blockquote',
        blocks: [
          {
            type: 'paragraph',
            inlines: [{ type: 'text', text: '空白のみメタ行の直前' }],
          },
        ],
      },
      {
        type: 'paragraph',
        inlines: [{ type: 'text', text: '[   ]' }],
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
  it('strong(**)・em(_)・取り消し線・インラインコード・インライン引用・リンク・裸 URL を解析する', () => {
    const nodes = parseMarkdownInlines(
      '**bold** _em_ ~~del~~ `code` ""quote"" ""cited""(https://example.com/q) [link](https://example.com) 参照 https://example.org/a.',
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
      { type: 'q', children: [{ type: 'text', text: 'quote' }] },
      { type: 'text', text: ' ' },
      {
        type: 'q',
        cite: 'https://example.com/q',
        children: [{ type: 'text', text: 'cited' }],
      },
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

  it('* 1つと __ 2つは解釈せずプレーンテキストとして残す', () => {
    const nodes = parseMarkdownInlines('*not em* __not strong__')
    expect(nodes).toEqual([{ type: 'text', text: '*not em* __not strong__' }])
  })

  it('空の "" と改行をまたぐ ""..."" はインライン引用として解釈しない', () => {
    expect(parseMarkdownInlines('""""')).toEqual([
      { type: 'text', text: '""""' },
    ])
    expect(parseMarkdownInlines('""line1\nline2""')).toEqual([
      { type: 'text', text: '""line1' },
      { type: 'break' },
      { type: 'text', text: 'line2""' },
    ])
  })

  it('""...""(url) の括弧入り URL を解析し、非 URL や不正 URL の括弧書きは消費せず後続テキストとして残す', () => {
    expect(
      parseMarkdownInlines('""引用""(https://en.wikipedia.org/wiki/Foo_(bar))'),
    ).toEqual([
      {
        type: 'q',
        cite: 'https://en.wikipedia.org/wiki/Foo_(bar)',
        children: [{ type: 'text', text: '引用' }],
      },
    ])
    expect(parseMarkdownInlines('""引用""(note)')).toEqual([
      { type: 'q', children: [{ type: 'text', text: '引用' }] },
      { type: 'text', text: '(note)' },
    ])
    expect(parseMarkdownInlines('""引用""(javascript:alert(1))')).toEqual([
      { type: 'q', children: [{ type: 'text', text: '引用' }] },
      { type: 'text', text: '(javascript:alert(1))' },
    ])
    expect(
      parseMarkdownInlines('""引用""(https://example.com | 作品名)'),
    ).toEqual([
      { type: 'q', children: [{ type: 'text', text: '引用' }] },
      { type: 'text', text: '(' },
      {
        type: 'link',
        href: 'https://example.com',
        children: [{ type: 'text', text: 'https://example.com' }],
      },
      { type: 'text', text: ' | 作品名)' },
    ])
  })

  it('javascript: スキームのリンクはリンク化せずテキストに無害化する', () => {
    const nodes = parseMarkdownInlines('[危険](javascript:alert(1))')
    expect(nodes).toEqual([{ type: 'text', text: '危険' }])
  })

  it('エスケープ文字（" を含む）と識別子内のアンダースコアを保護する', () => {
    const nodes = parseMarkdownInlines('\\*literal\\* \\"quoted\\" foo_bar_baz')
    expect(nodes).toEqual([
      { type: 'text', text: '*literal* "quoted" foo_bar_baz' },
    ])
  })
})
