import { MAX_NOTE_CONTENT_LENGTH, MAX_NOTE_RAW_LENGTH } from '../types'
import { createLocalizedError } from './localizedError'
import {
  parseMarkdownBlocks,
  type MarkdownBlockNode,
  type MarkdownInlineNode,
} from './markdown'

/**
 * Unicode コードポイント単位で文字数を数える（サロゲートペアの絵文字も1文字として扱う）。
 */
export function countNoteChars(text: string): number {
  return Array.from(text).length
}

function extractInlineText(nodes: MarkdownInlineNode[]): string {
  return nodes
    .map((node) => {
      switch (node.type) {
        case 'text':
        case 'code':
          return node.text
        case 'break':
          return '\n'
        case 'strong':
        case 'em':
        case 'del':
        case 'link':
        case 'q':
          return extractInlineText(node.children)
      }
    })
    .join('')
}

function extractBlockText(blocks: MarkdownBlockNode[]): string {
  return blocks
    .map((block) => {
      switch (block.type) {
        case 'paragraph':
          return extractInlineText(block.inlines)
        case 'code_block':
          return block.code
        case 'blockquote': {
          const body = extractBlockText(block.blocks)
          if (!block.caption) return body
          return `${body}\n— ${block.caption}`
        }
        case 'list':
          return block.items.map((item) => extractInlineText(item)).join('\n')
      }
    })
    .join('\n')
}

/**
 * Markdown 構文記号および `[label](url)` の URL 部分を除外したレンダリング後の可視テキストを抽出する。
 */
export function extractRenderedNoteText(text: string): string {
  if (!text) return ''
  return extractBlockText(parseMarkdownBlocks(text))
}

/**
 * レンダリング後の可視テキスト基準で文字数（Unicode コードポイント数）を数える。
 */
export function countRenderedNoteChars(text: string): number {
  return countNoteChars(extractRenderedNoteText(text))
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
 * 付箋本文の文字数制限（生テキスト物理上限・レンダリング後可視文字数上限）を検証する。超過時はエラーを送出する。
 */
export function validateNoteContent(
  content: string,
  maxChars = MAX_NOTE_CONTENT_LENGTH,
  maxRawChars = MAX_NOTE_RAW_LENGTH,
): void {
  const rawLength = countNoteChars(content)
  if (rawLength > maxRawChars) {
    throw createLocalizedError({
      en: `Card raw content must be within ${maxRawChars} characters (currently ${rawLength})`,
      ja: `Card の生テキストは ${maxRawChars} 文字以内で入力してください（現在 ${rawLength} 文字）`,
    })
  }

  const renderedLength = countRenderedNoteChars(content)
  if (renderedLength > maxChars) {
    throw createLocalizedError({
      en: `Card content must be within ${maxChars} characters (currently ${renderedLength})`,
      ja: `Card の本文は ${maxChars} 文字以内で入力してください（現在 ${renderedLength} 文字）`,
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
