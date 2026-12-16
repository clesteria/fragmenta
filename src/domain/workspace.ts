import { getLocalizedText, type Locale } from './i18n'

const VALID_WORKSPACE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/
const RESERVED_IDS = new Set(['.', '..', 'con', 'prn', 'aux', 'nul'])

/**
 * ワークスペース ID を検証し、不正な場合はエラーメッセージを返す。問題なければ null。
 */
export function validateWorkspaceId(
  id: string,
  existingIds: string[],
  currentId?: string,
  locale: Locale = 'en',
): string | null {
  const trimmed = id.trim()
  if (!trimmed) {
    return getLocalizedText(locale, {
      en: 'Please enter a workspace ID',
      ja: 'ワークスペース ID を入力してください',
    })
  }
  if (RESERVED_IDS.has(trimmed.toLowerCase())) {
    return getLocalizedText(locale, {
      en: 'This ID is reserved and cannot be used',
      ja: 'この ID は予約語のため使用できません',
    })
  }
  if (!VALID_WORKSPACE_ID_PATTERN.test(trimmed)) {
    return getLocalizedText(locale, {
      en: 'ID must be within 64 characters using only alphanumeric characters, hyphens (-), and underscores (_)',
      ja: 'ID は半角英数字・ハイフン（-）・アンダースコア（_）のみで 64 文字以内にしてください',
    })
  }
  if (trimmed !== currentId && existingIds.includes(trimmed)) {
    return getLocalizedText(locale, {
      en: 'A workspace with this ID already exists',
      ja: '同じ ID のワークスペースがすでに存在します',
    })
  }
  return null
}

/**
 * ワークスペース ID からリポジトリ内のデータファイルパスを生成する。
 */
export function buildWorkspaceFilePath(id: string): string {
  return `${id}/notes.json`
}

const WORKSPACE_ID_ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz'
const WORKSPACE_ID_LENGTH = 12

/**
 * ワークスペース ID（12文字のランダムな小文字英数字）を生成する。
 */
export function generateWorkspaceId(): string {
  const maxByte = 252 // 36 * 7: 剰余バイアスを避けるための上限
  const result: string[] = []
  const buf = new Uint8Array(24)
  while (result.length < WORKSPACE_ID_LENGTH) {
    crypto.getRandomValues(buf)
    for (
      let i = 0;
      i < buf.length && result.length < WORKSPACE_ID_LENGTH;
      i += 1
    ) {
      if (buf[i] < maxByte) {
        result.push(
          WORKSPACE_ID_ALPHABET[buf[i] % WORKSPACE_ID_ALPHABET.length],
        )
      }
    }
  }
  return result.join('')
}
