import { describe, expect, it } from 'vitest'
import {
  countNoteChars,
  countRenderedNoteChars,
  extractRenderedNoteText,
  getNoteSummary,
  sliceNoteChars,
  validateNoteContent,
} from './content'

describe('content domain', () => {
  it('サロゲートペアの絵文字を1文字としてカウントし切り詰める', () => {
    const text = 'あ😀い🌟う'
    expect(countNoteChars(text)).toBe(5)
    expect(sliceNoteChars(text, 3)).toBe('あ😀い')
  })

  it('Markdown構文記号やリンクURLを除外してレンダリング後テキストを抽出しカウントする', () => {
    expect(
      extractRenderedNoteText(
        '**太字** _強調_ ~~打消~~ `code` ""引用"" ""出典引用""(https://example.com/q)',
      ),
    ).toBe('太字 強調 打消 code 引用 出典引用')
    expect(
      extractRenderedNoteText(
        '[検索](https://example.com/path?q=%E3%81%82%E3%81%84)',
      ),
    ).toBe('検索')
    expect(
      countRenderedNoteChars(
        '[記事](https://example.com/' + 'a'.repeat(300) + ')',
      ),
    ).toBe(2)

    // 裸URLはそのままカウント対象に含める
    expect(countRenderedNoteChars('https://example.com/abc')).toBe(23)
  })

  it('引用メタ行の URL を除外し、可視テキスト（キャプション）のみカウントする', () => {
    const md = [
      '> 本文',
      '[https://example.com/book | 作品名 | 著者名]',
      '',
      '> URLのみ',
      '[https://example.com/only-url]',
    ].join('\n')

    expect(extractRenderedNoteText(md)).toBe(
      ['本文\n— 作品名, 著者名', 'URLのみ'].join('\n'),
    )
  })

  it('ブロック要素のマーカー・フェンスを除外し、ブロック間・項目間の区切りを改行としてカウントする', () => {
    const md = [
      '```ts',
      'const x = 1',
      '```',
      '',
      '> 引用1',
      '> 引用2',
      '',
      '- 項目A',
      '- 項目B',
    ].join('\n')

    expect(extractRenderedNoteText(md)).toBe(
      ['const x = 1', '引用1\n引用2', '項目A\n項目B'].join('\n'),
    )
  })

  it('レンダリング後256文字以内は検証を通過し、257文字でエラーを送出する', () => {
    const ok = '😀'.repeat(256)
    const ng = '😀'.repeat(257)

    expect(() => validateNoteContent(ok)).not.toThrow()
    expect(() => validateNoteContent(ng)).toThrow(/within 256 characters/)

    // 生テキストが256文字超でも、リンクURLを除いた可視文字数が256以下なら通過する
    const longUrlNote = `[リンク](https://example.com/${'a'.repeat(400)})`
    expect(() => validateNoteContent(longUrlNote)).not.toThrow()
  })

  it('生テキスト物理上限（2,048文字）を超過した場合はエラーを送出する', () => {
    const rawLimitOk = `[x](https://example.com/${'a'.repeat(2020)})` // 2045文字
    const rawLimitNg = `[x](https://example.com/${'a'.repeat(2025)})` // 2050文字

    expect(countNoteChars(rawLimitOk)).toBe(2045)
    expect(() => validateNoteContent(rawLimitOk)).not.toThrow()
    expect(countNoteChars(rawLimitNg)).toBe(2050)
    expect(() => validateNoteContent(rawLimitNg)).toThrow(
      /within 2048 characters/,
    )
  })

  it('先頭行からサマリーを生成する', () => {
    expect(getNoteSummary('# 見出しタイトル\n本文2行目', 10)).toBe(
      '見出しタイトル',
    )
    expect(getNoteSummary('あいうえおかきくけこ', 5)).toBe('あいうえお…')
  })
})
