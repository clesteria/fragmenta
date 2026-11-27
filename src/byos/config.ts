export type StorageMode = 'local' | 'remote'
export type RemoteProviderType = 'gitlab' | 's3' | 'webdav'
export type AuthMethod = 'oauth_pkce' | 'pat' | 'sigv4' | 'webdav'
export type WebDavAuthType = 'basic' | 'bearer'

export interface StorageProviderMeta {
  id: RemoteProviderType
  label: string
  authMethod: AuthMethod
  requiresClientId: boolean
}

const STORAGE_PROVIDER_METAS: Record<RemoteProviderType, StorageProviderMeta> =
  {
    gitlab: {
      id: 'gitlab',
      label: 'GitLab',
      authMethod: 'oauth_pkce',
      requiresClientId: true,
    },
    s3: {
      id: 's3',
      label: 'S3 互換',
      authMethod: 'sigv4',
      requiresClientId: false,
    },
    webdav: {
      id: 'webdav',
      label: 'WebDAV',
      authMethod: 'webdav',
      requiresClientId: false,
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
  /** S3 互換ストレージのエンドポイント URL */
  s3Endpoint: string
  /** S3 リージョン（R2 等は 'auto'） */
  s3Region: string
  /** S3 バケット名 */
  s3Bucket: string
  /** S3 オブジェクトキーのプレフィックス（任意） */
  s3Prefix: string
  /** S3 アクセスキー ID */
  s3AccessKeyId: string
  /** S3 シークレットアクセスキー */
  s3SecretAccessKey: string
  /** S3 Path-Style URL を使用するか（R2 / MinIO 等向け、既定 true） */
  s3ForcePathStyle: boolean
  /** S3 公開閲覧用ベース URL（任意・R2.dev / CDN 経由の匿名 GET 用、バケット名なし） */
  s3PublicUrl: string
  /** WebDAV ベース URL（例: https://cloud.example.com/remote.php/dav/files/user） */
  webdavUrl: string
  /** WebDAV 格納ルートパス（任意） */
  webdavRootPath: string
  /** WebDAV 認証方式 */
  webdavAuthType: WebDavAuthType
  /** WebDAV Basic 認証ユーザー名 */
  webdavUsername: string
  /** WebDAV Basic 認証パスワード / アプリパスワード */
  webdavPassword: string
  /** WebDAV Bearer トークン */
  webdavToken: string
}

const BYOS_CONFIG_STORAGE_KEY = 'fragmenta_byos_config_v1'

function normalizePrefix(prefix: string): string {
  return prefix.trim().replace(/^\/+|\/+$/g, '')
}

function normalizeProvider(value: unknown): RemoteProviderType {
  if (value === 's3' || value === 'webdav' || value === 'gitlab') {
    return value
  }
  return 'gitlab'
}

function normalizeWebDavAuthType(value: unknown): WebDavAuthType {
  if (value === 'bearer') {
    return 'bearer'
  }
  return 'basic'
}

export function isLocalhostHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase()
  return (
    normalized === 'localhost' ||
    normalized === '127.0.0.1' ||
    normalized === '[::1]' ||
    normalized === '::1'
  )
}

/**
 * BYOS 接続先 URL の形式とスキームを検証し、末尾スラッシュを除いた正規化済み URL を返す。
 * 原則 `https:` のみ許可し、ローカル開発用途（localhost / 127.0.0.1 / [::1]）に限り `http:` を許可する。
 */
export function validateByosUrl(
  rawUrl: string,
  options?: { allowEmpty?: boolean; label?: string },
): string {
  const label = options?.label ?? 'URL'
  const trimmed = rawUrl.trim().replace(/\/+$/, '')
  if (!trimmed) {
    if (options?.allowEmpty) return ''
    throw new Error(`${label} を入力してください`)
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error(`${label} の URL 形式が不正です`)
  }

  if (parsed.protocol === 'https:') {
    return trimmed
  }
  if (parsed.protocol === 'http:' && isLocalhostHostname(parsed.hostname)) {
    return trimmed
  }
  if (parsed.protocol === 'http:') {
    throw new Error(
      `${label} は https:// で始まる URL を指定してください（localhost / 127.0.0.1 / [::1] のみ http:// 可）`,
    )
  }
  throw new Error(
    `${label} に許可されていないスキーム（${parsed.protocol}）が指定されています`,
  )
}

function sanitizeLoadedByosUrl(
  rawUrl: unknown,
  fallback: string,
  options?: { allowEmpty?: boolean },
): string {
  if (typeof rawUrl !== 'string') return fallback
  try {
    return validateByosUrl(rawUrl, { allowEmpty: options?.allowEmpty })
  } catch {
    return fallback
  }
}

export function getDefaultByosConfig(): ByosConfig {
  const envMode = import.meta.env.VITE_STORAGE_MODE
  const envProvider = import.meta.env.VITE_STORAGE_PROVIDER
  return {
    mode: envMode === 'remote' ? 'remote' : 'local',
    provider: normalizeProvider(envProvider),
    gitlabUrl: sanitizeLoadedByosUrl(
      import.meta.env.VITE_GITLAB_URL,
      'https://gitlab.com',
    ),
    projectId: import.meta.env.VITE_GITLAB_PROJECT_ID || '',
    branch: import.meta.env.VITE_GITLAB_BRANCH || 'main',
    filePath: import.meta.env.VITE_GITLAB_FILE_PATH || 'notes.json',
    clientId: import.meta.env.VITE_GITLAB_CLIENT_ID || '',
    s3Endpoint: sanitizeLoadedByosUrl(import.meta.env.VITE_S3_ENDPOINT, '', {
      allowEmpty: true,
    }),
    s3Region: import.meta.env.VITE_S3_REGION || 'auto',
    s3Bucket: import.meta.env.VITE_S3_BUCKET || '',
    s3Prefix: normalizePrefix(import.meta.env.VITE_S3_PREFIX || ''),
    s3AccessKeyId: '',
    s3SecretAccessKey: '',
    s3ForcePathStyle: import.meta.env.VITE_S3_FORCE_PATH_STYLE !== 'false',
    s3PublicUrl: sanitizeLoadedByosUrl(import.meta.env.VITE_S3_PUBLIC_URL, '', {
      allowEmpty: true,
    }),
    webdavUrl: sanitizeLoadedByosUrl(import.meta.env.VITE_WEBDAV_URL, '', {
      allowEmpty: true,
    }),
    webdavRootPath: normalizePrefix(import.meta.env.VITE_WEBDAV_ROOT || ''),
    webdavAuthType: normalizeWebDavAuthType(
      import.meta.env.VITE_WEBDAV_AUTH_TYPE,
    ),
    webdavUsername: '',
    webdavPassword: '',
    webdavToken: '',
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
        parsed.mode === 'remote' ||
        (parsed.mode as string | undefined) === 'byos'
          ? 'remote'
          : parsed.mode === 'local'
            ? 'local'
            : defaults.mode,
      provider: normalizeProvider(parsed.provider ?? defaults.provider),
      gitlabUrl: sanitizeLoadedByosUrl(parsed.gitlabUrl, defaults.gitlabUrl),
      projectId: parsed.projectId ?? defaults.projectId,
      branch: parsed.branch ?? defaults.branch,
      filePath: parsed.filePath ?? defaults.filePath,
      clientId: parsed.clientId ?? defaults.clientId,
      s3Endpoint: sanitizeLoadedByosUrl(
        parsed.s3Endpoint,
        defaults.s3Endpoint,
        {
          allowEmpty: true,
        },
      ),
      s3Region: parsed.s3Region ?? defaults.s3Region,
      s3Bucket: parsed.s3Bucket ?? defaults.s3Bucket,
      s3Prefix: normalizePrefix(parsed.s3Prefix ?? defaults.s3Prefix),
      s3AccessKeyId: parsed.s3AccessKeyId ?? defaults.s3AccessKeyId,
      s3SecretAccessKey: parsed.s3SecretAccessKey ?? defaults.s3SecretAccessKey,
      s3ForcePathStyle:
        typeof parsed.s3ForcePathStyle === 'boolean'
          ? parsed.s3ForcePathStyle
          : defaults.s3ForcePathStyle,
      s3PublicUrl: sanitizeLoadedByosUrl(
        parsed.s3PublicUrl,
        defaults.s3PublicUrl,
        { allowEmpty: true },
      ),
      webdavUrl: sanitizeLoadedByosUrl(parsed.webdavUrl, defaults.webdavUrl, {
        allowEmpty: true,
      }),
      webdavRootPath: normalizePrefix(
        parsed.webdavRootPath ?? defaults.webdavRootPath,
      ),
      webdavAuthType: normalizeWebDavAuthType(
        parsed.webdavAuthType ?? defaults.webdavAuthType,
      ),
      webdavUsername: parsed.webdavUsername ?? defaults.webdavUsername,
      webdavPassword: parsed.webdavPassword ?? defaults.webdavPassword,
      webdavToken: parsed.webdavToken ?? defaults.webdavToken,
    }
  } catch {
    return defaults
  }
}

export function saveByosConfig(config: ByosConfig): ByosConfig {
  const gitlabRaw = config.gitlabUrl.trim().replace(/\/+$/, '')
  const gitlabUrl = gitlabRaw
    ? validateByosUrl(gitlabRaw, { label: 'GitLab URL' })
    : 'https://gitlab.com'
  const s3Endpoint = validateByosUrl(config.s3Endpoint, {
    allowEmpty: true,
    label: 'S3 Endpoint URL',
  })
  const s3PublicUrl = validateByosUrl(config.s3PublicUrl, {
    allowEmpty: true,
    label: '公開閲覧用 URL',
  })
  const webdavUrl = validateByosUrl(config.webdavUrl, {
    allowEmpty: true,
    label: 'WebDAV URL',
  })

  const normalized: ByosConfig = {
    ...config,
    mode: config.mode === 'remote' ? 'remote' : 'local',
    provider: normalizeProvider(config.provider),
    gitlabUrl,
    projectId: config.projectId.trim(),
    branch: config.branch.trim() || 'main',
    filePath: config.filePath.trim().replace(/^\/+/, '') || 'notes.json',
    clientId: config.clientId.trim(),
    s3Endpoint,
    s3Region: config.s3Region.trim() || 'auto',
    s3Bucket: config.s3Bucket.trim(),
    s3Prefix: normalizePrefix(config.s3Prefix),
    s3AccessKeyId: config.s3AccessKeyId.trim(),
    s3SecretAccessKey: config.s3SecretAccessKey.trim(),
    s3ForcePathStyle: config.s3ForcePathStyle,
    s3PublicUrl,
    webdavUrl,
    webdavRootPath: normalizePrefix(config.webdavRootPath),
    webdavAuthType: normalizeWebDavAuthType(config.webdavAuthType),
    webdavUsername: config.webdavUsername.trim(),
    webdavPassword: config.webdavPassword,
    webdavToken: config.webdavToken.trim(),
  }
  try {
    localStorage.setItem(BYOS_CONFIG_STORAGE_KEY, JSON.stringify(normalized))
  } catch {
    // ignore
  }
  return normalized
}

export function hasS3Credentials(config: ByosConfig): boolean {
  return (
    config.s3AccessKeyId.trim().length > 0 &&
    config.s3SecretAccessKey.trim().length > 0
  )
}

export function hasWebDavCredentials(config: ByosConfig): boolean {
  if (config.webdavAuthType === 'basic') {
    return (
      config.webdavUsername.trim().length > 0 &&
      config.webdavPassword.length > 0
    )
  }
  if (config.webdavAuthType === 'bearer') {
    return config.webdavToken.trim().length > 0
  }
  return false
}

export function getByosSnapshotKey(
  config: ByosConfig,
  filePathOverride?: string,
): string {
  const path = filePathOverride ?? config.filePath
  if (config.provider === 's3') {
    const hostKey = config.s3Endpoint || config.s3PublicUrl
    return `s3:${hostKey}:${config.s3Bucket}:${config.s3Prefix}:${path}`
  }
  if (config.provider === 'webdav') {
    return `webdav:${config.webdavUrl}:${config.webdavRootPath}:${path}`
  }
  return `${config.provider}:${config.gitlabUrl}:${config.projectId}:${config.branch}:${path}`
}
