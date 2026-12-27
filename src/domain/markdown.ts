const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

export type MarkdownInlineNode =
  | { type: 'text'; text: string }
  | { type: 'break' }
  | { type: 'code'; text: string }
  | { type: 'strong'; children: MarkdownInlineNode[] }
  | { type: 'em'; children: MarkdownInlineNode[] }
  | { type: 'del'; children: MarkdownInlineNode[] }
  | { type: 'link'; href: string; children: MarkdownInlineNode[] }
  | { type: 'q'; cite?: string; children: MarkdownInlineNode[] }

export type MarkdownBlockNode =
  | { type: 'paragraph'; inlines: MarkdownInlineNode[] }
  | { type: 'code_block'; code: string; language?: string }
  | {
      type: 'blockquote'
      blocks: MarkdownBlockNode[]
      cite?: string
      caption?: string
    }
  | { type: 'list'; ordered: boolean; items: MarkdownInlineNode[][] }

const MAX_INLINE_DEPTH = 8
const ESCAPABLE_CHARS = new Set(['\\', '`', '*', '_', '[', ']', '~', '>', '"'])
const TRAILING_URL_PUNCTUATION = /[.,;:!?)'"」』）】〉》]+$/

/**
 * Markdown 内のリンク・画像 URL を検証し、安全なスキーム（http / https / mailto / 相対パス）のみ許可する。
 * javascript: や data: などの危険なスキームは空文字へ無害化する。
 */
export function sanitizeMarkdownUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed) return ''

  // 制御文字・空白を除去した上でスキームの有無を検査する
  // eslint-disable-next-line no-control-regex
  const normalizedForCheck = trimmed.replace(/[\u0000-\u001f\u007f\s]+/g, '')
  if (
    normalizedForCheck.startsWith('#') ||
    normalizedForCheck.startsWith('/') ||
    normalizedForCheck.startsWith('./') ||
    normalizedForCheck.startsWith('../')
  ) {
    return trimmed
  }

  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(normalizedForCheck)
  if (!schemeMatch) {
    return trimmed
  }

  const protocol = `${schemeMatch[1].toLowerCase()}:`
  return ALLOWED_PROTOCOLS.has(protocol) ? trimmed : ''
}

/**
 * `cite` 属性用の URL を検証し、空白を含まない有効な `http:` / `https:` URL のみ返す。
 */
export function sanitizeCitationUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  if (!trimmed || /\s/.test(trimmed)) return ''
  const safe = sanitizeMarkdownUrl(trimmed)
  if (!safe || !/^https?:\/\//i.test(safe)) return ''
  try {
    const parsed = new URL(safe)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
      ? safe
      : ''
  } catch {
    return ''
  }
}

function appendText(nodes: MarkdownInlineNode[], text: string): void {
  if (!text) return
  const prev = nodes[nodes.length - 1]
  if (prev && prev.type === 'text') {
    prev.text += text
  } else {
    nodes.push({ type: 'text', text })
  }
}

/**
 * リンク URL 内の括弧バランスを考慮して閉じ括弧 `)` の位置を探す。
 */
function findClosingLinkParen(input: string, startIndex: number): number {
  let i = startIndex
  let parenDepth = 0
  while (i < input.length) {
    const ch = input[i]
    if (ch === '\\' && i + 1 < input.length) {
      i += 2
      continue
    }
    if (ch === '\n') return -1
    if (ch === '(') {
      parenDepth += 1
    } else if (ch === ')') {
      if (parenDepth === 0) return i
      parenDepth -= 1
    }
    i += 1
  }
  return -1
}

/**
 * 開始位置以降で指定デリミタの閉じ位置を探す（バックスラッシュエスケープと改行以外の単一行内を走査）。
 */
function findClosingDelimiter(
  input: string,
  startIndex: number,
  delimiter: string,
): number {
  let i = startIndex
  while (i < input.length) {
    if (input[i] === '\\' && i + 1 < input.length) {
      i += 2
      continue
    }
    if (input.startsWith(delimiter, i)) {
      return i
    }
    i += 1
  }
  return -1
}

/**
 * Markdown のインライン文字列（太字・斜体・打ち消し・コード・リンク・自動リンク）を軽量ノード列へ変換する。
 */
export function parseMarkdownInlines(
  input: string,
  depth = 0,
): MarkdownInlineNode[] {
  if (!input) return []
  if (depth >= MAX_INLINE_DEPTH) {
    return [{ type: 'text', text: input }]
  }

  const nodes: MarkdownInlineNode[] = []
  let i = 0

  while (i < input.length) {
    const ch = input[i]

    // 改行
    if (ch === '\n') {
      nodes.push({ type: 'break' })
      i += 1
      continue
    }

    // バックスラッシュエスケープ
    if (
      ch === '\\' &&
      i + 1 < input.length &&
      ESCAPABLE_CHARS.has(input[i + 1])
    ) {
      appendText(nodes, input[i + 1])
      i += 2
      continue
    }

    // インラインコード (`code`)
    if (ch === '`') {
      const end = input.indexOf('`', i + 1)
      if (end !== -1) {
        nodes.push({ type: 'code', text: input.slice(i + 1, end) })
        i = end + 1
        continue
      }
    }

    // Markdown リンク ([label](url)) / 出典付きインライン引用 ([url]""..."")
    if (ch === '[') {
      const closeBracket = findClosingDelimiter(input, i + 1, ']')
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        const closeParen = findClosingLinkParen(input, closeBracket + 2)
        if (closeParen !== -1) {
          const label = input.slice(i + 1, closeBracket)
          const rawHref = input.slice(closeBracket + 2, closeParen)
          if (!label.includes('\n') && !rawHref.includes('\n')) {
            const safeHref = sanitizeMarkdownUrl(rawHref)
            const children = parseMarkdownInlines(label, depth + 1)
            if (safeHref) {
              nodes.push({ type: 'link', href: safeHref, children })
            } else {
              // 危険なスキーム等はリンク化せずテキストノードとして無害化
              nodes.push(...children)
            }
            i = closeParen + 1
            continue
          }
        }
      } else if (
        closeBracket !== -1 &&
        input.startsWith('""', closeBracket + 1)
      ) {
        const rawUrl = input.slice(i + 1, closeBracket)
        const quoteStart = closeBracket + 1
        const quoteEnd = findClosingDelimiter(input, quoteStart + 2, '""')
        if (quoteEnd > quoteStart + 2 && !rawUrl.includes('\n')) {
          const inner = input.slice(quoteStart + 2, quoteEnd)
          if (!inner.includes('\n')) {
            const safeCite = sanitizeCitationUrl(rawUrl)
            const children = parseMarkdownInlines(inner, depth + 1)
            if (safeCite) {
              nodes.push({ type: 'q', cite: safeCite, children })
            } else {
              nodes.push({ type: 'q', children })
            }
            i = quoteEnd + 2
            continue
          }
        }
      }
    }

    // 裸 URL の自動リンク (http:// / https://)
    if (
      (input.startsWith('https://', i) || input.startsWith('http://', i)) &&
      (i === 0 || !/[a-zA-Z0-9_]/.test(input[i - 1]))
    ) {
      const rest = input.slice(i)
      const urlMatch = /^https?:\/\/[^\s<>[\]()「」『』【】（）]+/.exec(rest)
      if (urlMatch) {
        let rawUrl = urlMatch[0]
        rawUrl = rawUrl.replace(TRAILING_URL_PUNCTUATION, '')
        const safeHref = sanitizeMarkdownUrl(rawUrl)
        if (safeHref && rawUrl.length > 'https://'.length) {
          nodes.push({
            type: 'link',
            href: safeHref,
            children: [{ type: 'text', text: rawUrl }],
          })
          i += rawUrl.length
          continue
        }
      }
    }

    // 2文字デリミタ: 強調 (**), 取り消し線 (~~), インライン引用 ("")
    const two = input.slice(i, i + 2)
    if (two === '**' || two === '~~' || two === '""') {
      const end = findClosingDelimiter(input, i + 2, two)
      if (end > i + 2) {
        const inner = input.slice(i + 2, end)
        if (two === '""') {
          // 改行をまたぐ ""..."" は解釈しない（複数行引用は blockquote を使用）
          if (!inner.includes('\n')) {
            nodes.push({
              type: 'q',
              children: parseMarkdownInlines(inner, depth + 1),
            })
            i = end + 2
            continue
          }
        } else {
          const children = parseMarkdownInlines(inner, depth + 1)
          if (two === '~~') {
            nodes.push({ type: 'del', children })
          } else {
            nodes.push({ type: 'strong', children })
          }
          i = end + 2
          continue
        }
      }
    }

    // __ は strong / em のいずれとしても解釈せずテキストとして残す
    if (two === '__') {
      appendText(nodes, '__')
      i += 2
      continue
    }

    // 1文字デリミタ: em (_) のみに限定
    if (ch === '_') {
      // 英数字の途中のアンダースコア (foo_bar) は em にしない
      const isWordMiddleUnderscore = i > 0 && /[a-zA-Z0-9]/.test(input[i - 1])
      if (!isWordMiddleUnderscore) {
        const end = findClosingDelimiter(input, i + 1, ch)
        if (end > i + 1 && !input.slice(i + 1, end).includes('\n')) {
          const inner = input.slice(i + 1, end)
          nodes.push({
            type: 'em',
            children: parseMarkdownInlines(inner, depth + 1),
          })
          i = end + 1
          continue
        }
      }
    }

    appendText(nodes, ch)
    i += 1
  }

  return nodes
}

const FENCE_RE = /^(`{3,}|~{3,})(.*)$/
const BLOCKQUOTE_RE = /^>\s?(.*)$/
const UNORDERED_LIST_RE = /^\s*[-*+]\s+(.*)$/
const ORDERED_LIST_RE = /^\s*\d+\.\s+(.*)$/

/**
 * 引用ブロック直前行の AsciiDoc 風出典メタデータ（`[url | 作品名 | 著者名]` 等）を解析する。
 * 前後半角スペース 1 つ付きのパイプ（`split(' | ')`）で分割し、各要素をトリムする。
 */
function parseCitationMetaLine(
  line: string,
): { cite?: string; caption?: string } | null {
  const trimmed = line.trim()
  if (!trimmed.startsWith('[') || !trimmed.endsWith(']')) return null
  const inner = trimmed.slice(1, -1)
  if (!inner.trim()) return null

  const parts = inner
    .split(' | ')
    .map((part) => part.trim())
    .filter(Boolean)
  if (parts.length === 0) return null

  const first = parts[0]
  // eslint-disable-next-line no-control-regex
  const normalizedFirst = first.replace(/[\u0000-\u001f\u007f\s]+/g, '')
  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(normalizedFirst)
  const isHttpCandidate = /^https?:\/\//i.test(first)

  let cite: string | undefined
  let textParts = parts

  if (isHttpCandidate) {
    const safeUrl = sanitizeCitationUrl(first)
    if (safeUrl) cite = safeUrl
    textParts = parts.slice(1)
  } else if (hasScheme) {
    // javascript: や data: などの危険スキームも URL 候補として無害化し、テキストへ出さない
    textParts = parts.slice(1)
  }

  const caption = textParts.length > 0 ? textParts.join(', ') : undefined
  return { cite, caption }
}

/**
 * Markdown 文字列をブロック要素（段落・コードブロック・引用・1段リスト）配列へ変換する。
 * テーブル・タスクリスト・見出し・生 HTML・参照リンクは解釈せずプレーン段落として扱う。
 */
export function parseMarkdownBlocks(input: string): MarkdownBlockNode[] {
  const normalized = input.replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  const blocks: MarkdownBlockNode[] = []
  let paragraphLines: string[] = []

  const flushParagraph = () => {
    if (paragraphLines.length === 0) return
    const text = paragraphLines.join('\n')
    paragraphLines = []
    blocks.push({
      type: 'paragraph',
      inlines: parseMarkdownInlines(text),
    })
  }

  let i = 0
  while (i < lines.length) {
    const line = lines[i]

    // 空行
    if (line.trim() === '') {
      flushParagraph()
      i += 1
      continue
    }

    // フェンスコードブロック (``` / ~~~)
    const fenceMatch = FENCE_RE.exec(line)
    if (fenceMatch) {
      flushParagraph()
      const fenceChars = fenceMatch[1]
      const fenceChar = fenceChars[0]
      const fenceLen = fenceChars.length
      const language = fenceMatch[2].trim() || undefined
      const codeLines: string[] = []
      i += 1
      while (i < lines.length) {
        const closeMatch = FENCE_RE.exec(lines[i])
        if (
          closeMatch &&
          closeMatch[1][0] === fenceChar &&
          closeMatch[1].length >= fenceLen &&
          closeMatch[2].trim() === ''
        ) {
          i += 1
          break
        }
        codeLines.push(lines[i])
        i += 1
      }
      blocks.push({
        type: 'code_block',
        code: codeLines.join('\n'),
        language,
      })
      continue
    }

    // 引用直前行の出典メタデータ ([url | 作品名 | 著者名] 等)
    if (i + 1 < lines.length && BLOCKQUOTE_RE.test(lines[i + 1])) {
      const meta = parseCitationMetaLine(line)
      if (meta) {
        flushParagraph()
        i += 1
        const quoteLines: string[] = []
        while (i < lines.length) {
          const qMatch = BLOCKQUOTE_RE.exec(lines[i])
          if (!qMatch) break
          quoteLines.push(qMatch[1])
          i += 1
        }
        blocks.push({
          type: 'blockquote',
          blocks: parseMarkdownBlocks(quoteLines.join('\n')),
          ...(meta.cite ? { cite: meta.cite } : {}),
          ...(meta.caption ? { caption: meta.caption } : {}),
        })
        continue
      }
    }

    // 引用 (> ...)
    if (BLOCKQUOTE_RE.test(line)) {
      flushParagraph()
      const quoteLines: string[] = []
      while (i < lines.length) {
        const qMatch = BLOCKQUOTE_RE.exec(lines[i])
        if (!qMatch) break
        quoteLines.push(qMatch[1])
        i += 1
      }
      blocks.push({
        type: 'blockquote',
        blocks: parseMarkdownBlocks(quoteLines.join('\n')),
      })
      continue
    }

    // 1 段のみの箇条書き (ul / ol)
    const ulMatch = UNORDERED_LIST_RE.exec(line)
    const olMatch = ORDERED_LIST_RE.exec(line)
    if (ulMatch || olMatch) {
      flushParagraph()
      const ordered = Boolean(olMatch)
      const itemRe = ordered ? ORDERED_LIST_RE : UNORDERED_LIST_RE
      const items: MarkdownInlineNode[][] = []
      while (i < lines.length) {
        const m = itemRe.exec(lines[i])
        if (!m) break
        items.push(parseMarkdownInlines(m[1]))
        i += 1
      }
      blocks.push({
        type: 'list',
        ordered,
        items,
      })
      continue
    }

    paragraphLines.push(line)
    i += 1
  }

  flushParagraph()
  return blocks
}
