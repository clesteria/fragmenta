import { describe, expect, it } from 'vitest'
import {
  countNoteChars,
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

  it('200文字以内は検証を通過し、201文字でエラーを送出する', () => {
    const ok = '😀'.repeat(200)
    const ng = '😀'.repeat(201)

    expect(() => validateNoteContent(ok)).not.toThrow()
    expect(() => validateNoteContent(ng)).toThrow(/within 200 characters/)
  })

  it('先頭行からサマリーを生成する', () => {
    expect(getNoteSummary('# 見出しタイトル\n本文2行目', 10)).toBe(
      '見出しタイトル',
    )
    expect(getNoteSummary('あいうえおかきくけこ', 5)).toBe('あいうえお…')
  })
})
