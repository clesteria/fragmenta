import { getLocalizedText, type Locale } from './i18n'

const VALID_WORKSPACE_ID_PATTERN = /^[0-9a-z]{1,12}$/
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
      ja: 'Workspace ID を入力してください',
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
      en: 'ID must be 1 to 12 characters using only lowercase letters (a-z) and digits (0-9)',
      ja: 'ID は半角の小文字英数字（a-z, 0-9）のみで 1〜12 文字にしてください',
    })
  }
  if (trimmed !== currentId && existingIds.includes(trimmed)) {
    return getLocalizedText(locale, {
      en: 'A workspace with this ID already exists',
      ja: '同じ ID の Workspace がすでに存在します',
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
