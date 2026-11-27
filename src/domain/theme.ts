export const BASE16_KEYS = [
  'base00',
  'base01',
  'base02',
  'base03',
  'base04',
  'base05',
  'base06',
  'base07',
  'base08',
  'base09',
  'base0A',
  'base0B',
  'base0C',
  'base0D',
  'base0E',
  'base0F',
] as const

export type Base16Key = (typeof BASE16_KEYS)[number]

export type Base16Palette = {
  scheme?: string
  author?: string
} & Record<Base16Key, string>

const HEX_COLOR_RE = /^#?([0-9a-fA-F]{6})$/

function normalizeHex(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  const match = HEX_COLOR_RE.exec(trimmed)
  if (!match) return null
  return `#${match[1].toLowerCase()}`
}

/**
 * 16進カラー（#RRGGBB）の相対輝度（0〜1）を算出する。
 */
export function getHexLuminance(hex: string): number {
  const normalized = normalizeHex(hex)
  if (!normalized) return 0
  const r = parseInt(normalized.slice(1, 3), 16) / 255
  const g = parseInt(normalized.slice(3, 5), 16) / 255
  const b = parseInt(normalized.slice(5, 7), 16) / 255
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

export function isDarkHex(hex: string): boolean {
  return getHexLuminance(hex) < 0.5
}

/**
 * 背景色に対して十分なコントラストを持つ前景色（白または濃色）を返す。
 */
export function getContrastForeground(bgHex: string): string {
  return getHexLuminance(bgHex) > 0.55 ? '#181a1f' : '#ffffff'
}

/**
 * フラットな Base16 JSON、ネストされた colors JSON、または Base16 YAML テキストから
 * 16色パレットを解析・検証する。
 */
export function parseBase16Scheme(input: string): Base16Palette {
  const trimmed = input.trim()
  if (!trimmed) {
    throw new Error('Base16 テーマ定義が空です')
  }

  let rawMap: Record<string, unknown>

  if (trimmed.startsWith('{')) {
    let parsed: unknown
    try {
      parsed = JSON.parse(trimmed)
    } catch {
      throw new Error('JSON の形式が正しくありません')
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('JSON オブジェクト形式で入力してください')
    }
    const obj = parsed as Record<string, unknown>
    if (
      obj.colors &&
      typeof obj.colors === 'object' &&
      !Array.isArray(obj.colors)
    ) {
      rawMap = {
        ...obj,
        ...(obj.colors as Record<string, unknown>),
      }
    } else if (
      obj.palette &&
      typeof obj.palette === 'object' &&
      !Array.isArray(obj.palette)
    ) {
      rawMap = {
        ...obj,
        ...(obj.palette as Record<string, unknown>),
      }
    } else {
      rawMap = obj
    }
  } else {
    // Base16 YAML 等の行テキスト（key: "value" / key: value / key = "value"）を軽量パース
    rawMap = {}
    const lines = trimmed.split(/\r?\n/)
    for (const line of lines) {
      const cleaned = line.replace(/\s+#(?![0-9a-fA-F]{6}\b).*$/, '').trim()
      if (!cleaned || cleaned.startsWith('#')) continue
      const match = /^([a-zA-Z0-9_-]+)\s*[:=]\s*(.+)$/.exec(cleaned)
      if (!match) continue
      const key = match[1]
      const val = match[2]
        .trim()
        .replace(/^["']|["']$/g, '')
        .trim()
      rawMap[key] = val
    }
  }

  // 大文字小文字差（base0a vs base0A）を吸収
  const lowerMap = new Map<string, unknown>()
  for (const [k, v] of Object.entries(rawMap)) {
    lowerMap.set(k.toLowerCase(), v)
  }

  const missing: string[] = []
  const palette: Partial<Base16Palette> = {}

  const schemeVal = lowerMap.get('scheme') ?? lowerMap.get('name')
  if (typeof schemeVal === 'string' && schemeVal.trim()) {
    palette.scheme = schemeVal.trim()
  }
  const authorVal = lowerMap.get('author')
  if (typeof authorVal === 'string' && authorVal.trim()) {
    palette.author = authorVal.trim()
  }

  for (const key of BASE16_KEYS) {
    const normalized = normalizeHex(lowerMap.get(key.toLowerCase()))
    if (!normalized) {
      missing.push(key)
    } else {
      palette[key] = normalized
    }
  }

  if (missing.length > 0) {
    throw new Error(
      `必須の Base16 カラーが不足または不正です: ${missing.slice(0, 4).join(', ')}${
        missing.length > 4 ? ' ...' : ''
      }`,
    )
  }

  return palette as Base16Palette
}
