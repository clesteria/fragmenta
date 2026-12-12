const VALID_WORKSPACE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/
const RESERVED_IDS = new Set(['.', '..', 'con', 'prn', 'aux', 'nul'])

/**
 * ワークスペース ID を検証し、不正な場合はエラーメッセージを返す。問題なければ null。
 */
export function validateWorkspaceId(
  id: string,
  existingIds: string[],
  currentId?: string,
): string | null {
  const trimmed = id.trim()
  if (!trimmed) {
    return 'Please enter a workspace ID'
  }
  if (RESERVED_IDS.has(trimmed.toLowerCase())) {
    return 'This ID is reserved and cannot be used'
  }
  if (!VALID_WORKSPACE_ID_PATTERN.test(trimmed)) {
    return 'ID must be within 64 characters using only alphanumeric characters, hyphens (-), and underscores (_)'
  }
  if (trimmed !== currentId && existingIds.includes(trimmed)) {
    return 'A workspace with this ID already exists'
  }
  return null
}

/**
 * ワークスペース ID からリポジトリ内のデータファイルパスを生成する。
 */
export function buildWorkspaceFilePath(id: string): string {
  return `data/${id}.json`
}

/**
 * 任意指定がない場合のワークスペース ID（UUID）を生成する。
 */
export function generateWorkspaceId(): string {
  return crypto.randomUUID()
}
