import { MAX_NOTE_CONTENT_LENGTH } from '../types'
import { createLocalizedError } from './localizedError'

/**
 * Unicode コードポイント単位で文字数を数える（サロゲートペアの絵文字も1文字として扱う）。
 */
export function countNoteChars(text: string): number {
  return Array.from(text).length
}

/**
 * 指定された最大文字数（コードポイント単位）で文字列を切り詰める。
 */
export function sliceNoteChars(text: string, maxChars: number): string {
  const chars = Array.from(text)
  if (chars.length <= maxChars) return text
  return chars.slice(0, maxChars).join('')
}

/**
 * 付箋本文の文字数制限を検証する。超過時はエラーを送出する。
 */
export function validateNoteContent(
  content: string,
  maxChars = MAX_NOTE_CONTENT_LENGTH,
): void {
  const length = countNoteChars(content)
  if (length > maxChars) {
    throw createLocalizedError({
      en: `Card content must be within ${maxChars} characters (currently ${length})`,
      ja: `付箋の本文は ${maxChars} 文字以内で入力してください（現在 ${length} 文字）`,
    })
  }
}

/**
 * タイトル廃止後の付箋識別用プレビュー文字列を生成する（1行目ベース）。
 */
export function getNoteSummary(content: string, maxChars = 28): string {
  const firstLine =
    content
      .split(/\r?\n/)
      .map((line) => line.replace(/^#+\s*/, '').trim())
      .find((line) => line.length > 0) ?? ''

  if (!firstLine) return ''
  const chars = Array.from(firstLine)
  if (chars.length <= maxChars) return firstLine
  return `${chars.slice(0, maxChars).join('')}…`
}
