export type StorageMode = 'local' | 'byos'

/**
 * BYOS（Bring Your Own Storage）接続設定。
 */
export interface ByosConfig {
  mode: StorageMode
  /** 未認証の閲覧専用モードで読み取る公開 JSON URL（任意） */
  publicJsonUrl: string
  /** GitLab サーバーベース URL（例: https://gitlab.com） */
  gitlabUrl: string
  /** GitLab プロジェクト ID または group/project パス */
  projectId: string
  /** 対象ブランチ名 */
  branch: string
  /** リポジトリ内の JSON ファイルパス */
  filePath: string
  /** GitLab OAuth Application の Client ID（PKCE 用） */
  clientId: string
}

const BYOS_CONFIG_STORAGE_KEY = 'fragmenta_byos_config_v1'

export function getDefaultByosConfig(): ByosConfig {
  const envMode = import.meta.env.VITE_BYOS_MODE
  return {
    mode: envMode === 'byos' ? 'byos' : 'local',
    publicJsonUrl: import.meta.env.VITE_BYOS_PUBLIC_URL || '',
    gitlabUrl: import.meta.env.VITE_BYOS_GITLAB_URL || 'https://gitlab.com',
    projectId: import.meta.env.VITE_BYOS_PROJECT_ID || '',
    branch: import.meta.env.VITE_BYOS_BRANCH || 'main',
    filePath: import.meta.env.VITE_BYOS_FILE_PATH || 'notes.json',
    clientId: import.meta.env.VITE_BYOS_CLIENT_ID || '',
  }
}

export function loadByosConfig(): ByosConfig {
  const defaults = getDefaultByosConfig()
  try {
    const raw = localStorage.getItem(BYOS_CONFIG_STORAGE_KEY)
    if (!raw) return defaults
    const parsed = JSON.parse(raw) as Partial<ByosConfig>
    return {
      mode:
        parsed.mode === 'byos' || parsed.mode === 'local'
          ? parsed.mode
          : defaults.mode,
      publicJsonUrl: parsed.publicJsonUrl ?? defaults.publicJsonUrl,
      gitlabUrl: (parsed.gitlabUrl ?? defaults.gitlabUrl).replace(/\/+$/, ''),
      projectId: parsed.projectId ?? defaults.projectId,
      branch: parsed.branch ?? defaults.branch,
      filePath: parsed.filePath ?? defaults.filePath,
      clientId: parsed.clientId ?? defaults.clientId,
    }
  } catch {
    return defaults
  }
}

export function saveByosConfig(config: ByosConfig): ByosConfig {
  const normalized: ByosConfig = {
    ...config,
    gitlabUrl: config.gitlabUrl.trim().replace(/\/+$/, '') || 'https://gitlab.com',
    projectId: config.projectId.trim(),
    branch: config.branch.trim() || 'main',
    filePath: config.filePath.trim().replace(/^\/+/, '') || 'notes.json',
    clientId: config.clientId.trim(),
    publicJsonUrl: config.publicJsonUrl.trim(),
  }
  try {
    localStorage.setItem(BYOS_CONFIG_STORAGE_KEY, JSON.stringify(normalized))
  } catch {
    // ignore
  }
  return normalized
}

export function getByosSnapshotKey(
  config: ByosConfig,
  filePathOverride?: string,
): string {
  const path = filePathOverride ?? config.filePath
  return `gitlab:${config.gitlabUrl}:${config.projectId}:${config.branch}:${path}`
}
