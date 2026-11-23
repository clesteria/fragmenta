export type StorageMode = 'local' | 'byos'
export type RemoteProviderType = 'gitlab'
export type AuthMethod = 'oauth_pkce' | 'pat'

export interface StorageProviderMeta {
  id: RemoteProviderType
  label: string
  authMethod: AuthMethod
  requiresClientId: boolean
}

const STORAGE_PROVIDER_METAS: Record<RemoteProviderType, StorageProviderMeta> = {
  gitlab: {
    id: 'gitlab',
    label: 'GitLab',
    authMethod: 'oauth_pkce',
    requiresClientId: true,
  },
}

export function getStorageProviderMeta(
  provider: RemoteProviderType = 'gitlab',
): StorageProviderMeta {
  return STORAGE_PROVIDER_METAS[provider] ?? STORAGE_PROVIDER_METAS.gitlab
}

/**
 * BYOS（Bring Your Own Storage）接続設定。
 */
export interface ByosConfig {
  mode: StorageMode
  /** 外部ストレージプロバイダ種別（旧設定からの移行時は 'gitlab' へフォールバック） */
  provider: RemoteProviderType
  /** リモートサーバーベース URL（例: https://gitlab.com） */
  gitlabUrl: string
  /** リポジトリ / プロジェクト ID または owner/repo パス */
  projectId: string
  /** 対象ブランチ名 */
  branch: string
  /** リポジトリ内の JSON ファイルパス */
  filePath: string
  /** OAuth Application の Client ID（PKCE 用） */
  clientId: string
}

const BYOS_CONFIG_STORAGE_KEY = 'fragmenta_byos_config_v1'

export function getDefaultByosConfig(): ByosConfig {
  const envMode = import.meta.env.VITE_BYOS_MODE
  return {
    mode: envMode === 'byos' ? 'byos' : 'local',
    provider: 'gitlab',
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
      provider: parsed.provider === 'gitlab' ? parsed.provider : defaults.provider,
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
    provider: config.provider ?? 'gitlab',
    gitlabUrl: config.gitlabUrl.trim().replace(/\/+$/, '') || 'https://gitlab.com',
    projectId: config.projectId.trim(),
    branch: config.branch.trim() || 'main',
    filePath: config.filePath.trim().replace(/^\/+/, '') || 'notes.json',
    clientId: config.clientId.trim(),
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
  return `${config.provider}:${config.gitlabUrl}:${config.projectId}:${config.branch}:${path}`
}
