import {
  createLocalizedError,
  validateWorkspaceId,
  type LocalizedText,
} from '../domain'
import { kvStore } from '../storage/kvStore'

export type StorageMode = 'local' | 'remote'
export type RemoteProviderType = 'gitlab' | 's3'
export type AuthMethod = 'oauth_pkce' | 'pat' | 'sigv4'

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
      label: 'S3-compatible',
      authMethod: 'sigv4',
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
  /** OAuth Application の Client ID（PKCE 用） */
  clientId: string
  /** S3 互換ストレージのエンドポイント URL */
  s3Endpoint: string
  /** S3 リージョン（R2 等は 'auto'） */
  s3Region: string
  /** S3 バケット名 */
  s3Bucket: string
  /** S3 アクセスキー ID */
  s3AccessKeyId: string
  /** S3 シークレットアクセスキー */
  s3SecretAccessKey: string
  /** S3 Path-Style URL を使用するか（R2 / MinIO 等向け、既定 true） */
  s3ForcePathStyle: boolean
  /** S3 公開閲覧用ベース URL（任意・R2.dev / CDN 経由の匿名 GET 用、バケット名なし） */
  s3PublicUrl: string
}

const BYOS_CONFIG_STORAGE_KEY = 'fragmenta_byos_config_v1'

function isSupportedProvider(value: unknown): value is RemoteProviderType {
  return value === 's3' || value === 'gitlab'
}

function normalizeProvider(value: unknown): RemoteProviderType {
  return isSupportedProvider(value) ? value : 'gitlab'
}

function isLocalhostHostname(hostname: string): boolean {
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
  options?: { allowEmpty?: boolean; label?: string | LocalizedText },
): string {
  const rawLabel = options?.label ?? 'URL'
  const label =
    typeof rawLabel === 'string' ? { en: rawLabel, ja: rawLabel } : rawLabel
  const trimmed = rawUrl.trim().replace(/\/+$/, '')
  if (!trimmed) {
    if (options?.allowEmpty) return ''
    throw createLocalizedError({
      en: `Please enter ${label.en}`,
      ja: `${label.ja} を入力してください`,
    })
  }

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw createLocalizedError({
      en: `Invalid URL format for ${label.en}`,
      ja: `${label.ja} の URL 形式が不正です`,
    })
  }

  if (parsed.protocol === 'https:') {
    return trimmed
  }
  if (parsed.protocol === 'http:' && isLocalhostHostname(parsed.hostname)) {
    return trimmed
  }
  if (parsed.protocol === 'http:') {
    throw createLocalizedError({
      en: `${label.en} must start with https:// (http:// is allowed only for localhost / 127.0.0.1 / [::1])`,
      ja: `${label.ja} は https:// で始まる URL を指定してください（localhost / 127.0.0.1 / [::1] のみ http:// 可）`,
    })
  }
  throw createLocalizedError({
    en: `Disallowed URL scheme (${parsed.protocol}) specified for ${label.en}`,
    ja: `${label.ja} に許可されていないスキーム（${parsed.protocol}）が指定されています`,
  })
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

const S3_BUCKET_PATTERN = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/
const IPV4_PATTERN = /^(?:\d{1,3}\.){3}\d{1,3}$/

/**
 * S3 バケット名の形式を AWS S3 準拠ルールで検証し、トリム済みバケット名を返す。
 */
export function validateS3BucketName(
  rawBucket: string,
  options?: { allowEmpty?: boolean; label?: string | LocalizedText },
): string {
  const rawLabel = options?.label ?? {
    en: 'S3 bucket name',
    ja: 'S3 バケット名',
  }
  const label =
    typeof rawLabel === 'string' ? { en: rawLabel, ja: rawLabel } : rawLabel
  const trimmed = rawBucket.trim()
  if (!trimmed) {
    if (options?.allowEmpty) return ''
    throw createLocalizedError({
      en: `Please enter ${label.en}`,
      ja: `${label.ja} を入力してください`,
    })
  }

  if (
    !S3_BUCKET_PATTERN.test(trimmed) ||
    trimmed.includes('..') ||
    IPV4_PATTERN.test(trimmed)
  ) {
    throw createLocalizedError({
      en: `Invalid ${label.en} format (must be 3-63 chars, lowercase letters, numbers, hyphens, or dots; no ".." or IP address format)`,
      ja: `${label.ja} の形式が不正です（3〜63 文字の英小文字・数字・ハイフン・ドットのみ、".." や IP アドレス形式は不可）`,
    })
  }

  return trimmed
}

function sanitizeLoadedS3Bucket(
  rawBucket: unknown,
  fallback: string,
  options?: { allowEmpty?: boolean },
): string {
  if (typeof rawBucket !== 'string') return fallback
  try {
    return validateS3BucketName(rawBucket, { allowEmpty: options?.allowEmpty })
  } catch {
    return fallback
  }
}

export function getLocalDefaultByosConfig(): ByosConfig {
  return {
    mode: 'local',
    provider: 'gitlab',
    gitlabUrl: 'https://gitlab.com',
    projectId: '',
    branch: 'main',
    clientId: '',
    s3Endpoint: '',
    s3Region: 'auto',
    s3Bucket: '',
    s3AccessKeyId: '',
    s3SecretAccessKey: '',
    s3ForcePathStyle: true,
    s3PublicUrl: '',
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
    clientId: import.meta.env.VITE_GITLAB_CLIENT_ID || '',
    s3Endpoint: sanitizeLoadedByosUrl(import.meta.env.VITE_S3_ENDPOINT, '', {
      allowEmpty: true,
    }),
    s3Region: import.meta.env.VITE_S3_REGION || 'auto',
    s3Bucket: sanitizeLoadedS3Bucket(import.meta.env.VITE_S3_BUCKET, '', {
      allowEmpty: true,
    }),
    s3AccessKeyId: '',
    s3SecretAccessKey: '',
    s3ForcePathStyle: import.meta.env.VITE_S3_FORCE_PATH_STYLE !== 'false',
    s3PublicUrl: sanitizeLoadedByosUrl(import.meta.env.VITE_S3_PUBLIC_URL, '', {
      allowEmpty: true,
    }),
  }
}

/**
 * 任意の入力オブジェクトをデフォルト値で補完しながら安全な ByosConfig へ正規化する。
 */
function normalizeByosConfig(
  raw: unknown,
  defaults: ByosConfig = getLocalDefaultByosConfig(),
): ByosConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...defaults }
  }
  const parsed = raw as Omit<Partial<ByosConfig>, 'provider'> & {
    provider?: unknown
  }
  const hasUnsupportedProvider =
    parsed.provider !== undefined && !isSupportedProvider(parsed.provider)
  return {
    mode: hasUnsupportedProvider
      ? 'local'
      : parsed.mode === 'remote' ||
          (parsed.mode as string | undefined) === 'byos'
        ? 'remote'
        : parsed.mode === 'local'
          ? 'local'
          : defaults.mode,
    provider: normalizeProvider(parsed.provider ?? defaults.provider),
    gitlabUrl: sanitizeLoadedByosUrl(parsed.gitlabUrl, defaults.gitlabUrl),
    projectId: parsed.projectId ?? defaults.projectId,
    branch: parsed.branch ?? defaults.branch,
    clientId: parsed.clientId ?? defaults.clientId,
    s3Endpoint: sanitizeLoadedByosUrl(parsed.s3Endpoint, defaults.s3Endpoint, {
      allowEmpty: true,
    }),
    s3Region: parsed.s3Region ?? defaults.s3Region,
    s3Bucket: sanitizeLoadedS3Bucket(parsed.s3Bucket, defaults.s3Bucket, {
      allowEmpty: true,
    }),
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
  }
}

export function loadByosConfig(): ByosConfig {
  const defaults = getDefaultByosConfig()
  try {
    const raw = kvStore.getItem(BYOS_CONFIG_STORAGE_KEY)
    if (!raw) return defaults
    return normalizeByosConfig(JSON.parse(raw), defaults)
  } catch {
    return defaults
  }
}

/**
 * ユーザー入力された ByosConfig を URL 検証付きで正規化して返す。
 */
export function sanitizeByosConfigForSave(config: ByosConfig): ByosConfig {
  const provider = normalizeProvider(config.provider)
  const gitlabRaw = config.gitlabUrl.trim().replace(/\/+$/, '')
  const gitlabUrl = gitlabRaw
    ? validateByosUrl(gitlabRaw, { label: 'GitLab URL' })
    : 'https://gitlab.com'
  const s3Endpoint = validateByosUrl(config.s3Endpoint, {
    allowEmpty: true,
    label: 'S3 Endpoint URL',
  })
  const s3PublicUrl =
    import.meta.env.VITE_TAURI === 'true' && provider === 's3'
      ? ''
      : validateByosUrl(config.s3PublicUrl, {
          allowEmpty: true,
          label: { en: 'Public read URL', ja: '公開閲覧用 URL' },
        })
  const s3Bucket = validateS3BucketName(config.s3Bucket, {
    allowEmpty: true,
    label: { en: 'S3 bucket name', ja: 'S3 バケット名' },
  })

  return {
    ...config,
    mode: config.mode === 'remote' ? 'remote' : 'local',
    provider,
    gitlabUrl,
    projectId: config.projectId.trim(),
    branch: config.branch.trim() || 'main',
    clientId: config.clientId.trim(),
    s3Endpoint,
    s3Region: config.s3Region.trim() || 'auto',
    s3Bucket,
    s3AccessKeyId: config.s3AccessKeyId.trim(),
    s3SecretAccessKey: config.s3SecretAccessKey.trim(),
    s3ForcePathStyle: config.s3ForcePathStyle,
    s3PublicUrl,
  }
}

export function saveByosConfig(config: ByosConfig): ByosConfig {
  const normalized = sanitizeByosConfigForSave(config)
  try {
    kvStore.setItem(BYOS_CONFIG_STORAGE_KEY, JSON.stringify(normalized))
  } catch {
    // ignore
  }
  return normalized
}

/**
 * ワークスペースに紐づく BYOS 設定を解決する。未設定時はローカル既定値を返す。
 */
export function resolveWorkspaceByosConfig(workspace: {
  byosConfig?: ByosConfig
}): ByosConfig {
  if (!workspace.byosConfig) {
    return getLocalDefaultByosConfig()
  }
  return normalizeByosConfig(workspace.byosConfig, getLocalDefaultByosConfig())
}

/**
 * ワークスペースのリモート同期対象ファイルパス（<workspace_id>/notes.json）を解決する。
 */
export function getWorkspaceSyncFilePath(workspace: {
  id?: string
  syncFilePath?: string
}): string {
  const id = workspace.id?.trim()
  if (id) return `${id}/notes.json`
  const fromMeta = workspace.syncFilePath?.trim().replace(/^\/+/, '')
  return fromMeta || 'default/notes.json'
}

export function hasS3Credentials(config: ByosConfig): boolean {
  return (
    config.s3AccessKeyId.trim().length > 0 &&
    config.s3SecretAccessKey.trim().length > 0
  )
}

/**
 * S3 定期自動同期の対象（S3 プロバイダかつ書き込み用認証情報を保持）かを判定する。
 * 公開 URL のみの読み取り専用設定や他プロバイダは対象外とする。
 */
export function isS3AutoSyncEligible(config: ByosConfig): boolean {
  return (
    config.mode === 'remote' &&
    config.provider === 's3' &&
    hasS3Credentials(config)
  )
}

export function getByosSnapshotKey(
  config: ByosConfig,
  filePathOverride = 'notes.json',
): string {
  const path = filePathOverride
  if (config.provider === 's3') {
    const hostKey = config.s3Endpoint || config.s3PublicUrl
    return `s3:${hostKey}:${config.s3Bucket}:${path}`
  }
  return `${config.provider}:${config.gitlabUrl}:${config.projectId}:${config.branch}:${path}`
}

/**
 * 2 つの BYOS 設定が同一の保存先ターゲット（認証情報を除く）を指しているかを判定する。
 */
export function isSameByosRemoteTarget(a: ByosConfig, b: ByosConfig): boolean {
  if (a.mode !== b.mode || a.provider !== b.provider) return false
  if (a.mode === 'local') return true
  if (a.provider === 'gitlab') {
    return (
      a.gitlabUrl.trim().replace(/\/+$/, '') ===
        b.gitlabUrl.trim().replace(/\/+$/, '') &&
      a.projectId.trim() === b.projectId.trim() &&
      (a.branch.trim() || 'main') === (b.branch.trim() || 'main')
    )
  }
  return (
    a.s3PublicUrl.trim().replace(/\/+$/, '') ===
      b.s3PublicUrl.trim().replace(/\/+$/, '') &&
    a.s3Endpoint.trim().replace(/\/+$/, '') ===
      b.s3Endpoint.trim().replace(/\/+$/, '') &&
    a.s3Bucket.trim() === b.s3Bucket.trim()
  )
}

export interface PublicEnvConfigResolution {
  /** ビルド時環境変数で公開モード（VITE_STORAGE_MODE=remote）が指定されているか */
  isConfigured: boolean
  /** 有効な公開接続設定（未指定または設定不備時は null） */
  config: ByosConfig | null
  /** 公開ワークスペース ID（VITE_PUBLIC_WORKSPACE_ID、既定 'default'） */
  workspaceId: string
  /** ワークスペース機能の有効・無効（公開モード時のみ VITE_ENABLE_WORKSPACES=false で無効化） */
  workspacesEnabled: boolean
  /** 設定不備時の警告メッセージ（正常時および未指定時は null） */
  warning: LocalizedText | null
}

function readEnvString(env: Record<string, unknown>, key: string): string {
  const val = env[key]
  return typeof val === 'string' ? val.trim() : ''
}

/**
 * ビルド時環境変数 VITE_ENABLE_SHARE_LINK が明示的に 'true' の場合のみ共有リンク機能を有効化する。
 */
export function isShareLinkEnabled(
  env: Record<string, unknown> = import.meta.env as Record<string, unknown>,
): boolean {
  return readEnvString(env, 'VITE_ENABLE_SHARE_LINK').toLowerCase() === 'true'
}

/**
 * ビルド時環境変数（.env）から公開ワークスペース設定を検証・解決する。
 * 設定ミス時は公開モードとして動作させず（config: null）、警告メッセージを返す。
 */
export function resolvePublicWorkspaceEnvConfig(
  env: Record<string, unknown> = import.meta.env as Record<string, unknown>,
): PublicEnvConfigResolution {
  const enableWorkspacesFlag =
    readEnvString(env, 'VITE_ENABLE_WORKSPACES').toLowerCase() !== 'false'
  const envMode = readEnvString(env, 'VITE_STORAGE_MODE')
  if (envMode !== 'remote') {
    return {
      isConfigured: false,
      config: null,
      workspaceId: 'default',
      workspacesEnabled: true,
      warning: null,
    }
  }

  const workspaceId =
    readEnvString(env, 'VITE_PUBLIC_WORKSPACE_ID') || 'default'
  const idErrorEn = validateWorkspaceId(workspaceId, [], undefined, 'en')
  if (idErrorEn) {
    return {
      isConfigured: true,
      config: null,
      workspaceId: 'default',
      workspacesEnabled: true,
      warning: {
        en: `Public mode was disabled because VITE_PUBLIC_WORKSPACE_ID is invalid (${idErrorEn}).`,
        ja: `VITE_PUBLIC_WORKSPACE_ID が不正なため、公開モードは無効化されました。`,
      },
    }
  }

  const rawProvider = readEnvString(env, 'VITE_STORAGE_PROVIDER')
  if (rawProvider && !isSupportedProvider(rawProvider)) {
    return {
      isConfigured: true,
      config: null,
      workspaceId,
      workspacesEnabled: true,
      warning: {
        en: `Public mode was disabled because VITE_STORAGE_PROVIDER ("${rawProvider}") is unsupported.`,
        ja: `VITE_STORAGE_PROVIDER（"${rawProvider}"）が未対応のため、公開モードは無効化されました。`,
      },
    }
  }

  const provider: RemoteProviderType = normalizeProvider(
    rawProvider || undefined,
  )

  if (provider === 'gitlab') {
    const rawGitlabUrl = readEnvString(env, 'VITE_GITLAB_URL')
    let gitlabUrl = 'https://gitlab.com'
    if (rawGitlabUrl) {
      try {
        gitlabUrl = validateByosUrl(rawGitlabUrl, { label: 'VITE_GITLAB_URL' })
      } catch {
        return {
          isConfigured: true,
          config: null,
          workspaceId,
          workspacesEnabled: true,
          warning: {
            en: 'Public mode was disabled because VITE_GITLAB_URL is invalid.',
            ja: 'VITE_GITLAB_URL の形式が不正なため、公開モードは無効化されました。',
          },
        }
      }
    }

    const projectId = readEnvString(env, 'VITE_GITLAB_PROJECT_ID')
    if (!projectId) {
      return {
        isConfigured: true,
        config: null,
        workspaceId,
        workspacesEnabled: true,
        warning: {
          en: 'Public mode was disabled because VITE_GITLAB_PROJECT_ID is missing.',
          ja: 'VITE_GITLAB_PROJECT_ID が未設定のため、公開モードは無効化されました。',
        },
      }
    }

    const config: ByosConfig = {
      ...getLocalDefaultByosConfig(),
      mode: 'remote',
      provider: 'gitlab',
      gitlabUrl,
      projectId,
      branch: readEnvString(env, 'VITE_GITLAB_BRANCH') || 'main',
      clientId: readEnvString(env, 'VITE_GITLAB_CLIENT_ID'),
    }
    return {
      isConfigured: true,
      config,
      workspaceId,
      workspacesEnabled: enableWorkspacesFlag,
      warning: null,
    }
  }

  const rawS3Endpoint = readEnvString(env, 'VITE_S3_ENDPOINT')
  let s3Endpoint = ''
  if (rawS3Endpoint) {
    try {
      s3Endpoint = validateByosUrl(rawS3Endpoint, {
        allowEmpty: true,
        label: 'VITE_S3_ENDPOINT',
      })
    } catch {
      return {
        isConfigured: true,
        config: null,
        workspaceId,
        workspacesEnabled: true,
        warning: {
          en: 'Public mode was disabled because VITE_S3_ENDPOINT is invalid.',
          ja: 'VITE_S3_ENDPOINT の形式が不正なため、公開モードは無効化されました。',
        },
      }
    }
  }

  const rawS3PublicUrl = readEnvString(env, 'VITE_S3_PUBLIC_URL')
  let s3PublicUrl = ''
  if (rawS3PublicUrl) {
    try {
      s3PublicUrl = validateByosUrl(rawS3PublicUrl, {
        allowEmpty: true,
        label: 'VITE_S3_PUBLIC_URL',
      })
    } catch {
      return {
        isConfigured: true,
        config: null,
        workspaceId,
        workspacesEnabled: true,
        warning: {
          en: 'Public mode was disabled because VITE_S3_PUBLIC_URL is invalid.',
          ja: 'VITE_S3_PUBLIC_URL の形式が不正なため、公開モードは無効化されました。',
        },
      }
    }
  }

  const rawS3Bucket = readEnvString(env, 'VITE_S3_BUCKET')
  let s3Bucket = ''
  if (rawS3Bucket) {
    try {
      s3Bucket = validateS3BucketName(rawS3Bucket, {
        allowEmpty: true,
        label: 'VITE_S3_BUCKET',
      })
    } catch {
      return {
        isConfigured: true,
        config: null,
        workspaceId,
        workspacesEnabled: true,
        warning: {
          en: 'Public mode was disabled because VITE_S3_BUCKET is invalid.',
          ja: 'VITE_S3_BUCKET の形式が不正なため、公開モードは無効化されました。',
        },
      }
    }
  }

  if (!s3PublicUrl && (!s3Endpoint || !s3Bucket)) {
    return {
      isConfigured: true,
      config: null,
      workspaceId,
      workspacesEnabled: true,
      warning: {
        en: 'Public mode was disabled because S3 destination settings (VITE_S3_PUBLIC_URL or VITE_S3_ENDPOINT + VITE_S3_BUCKET) are incomplete.',
        ja: 'S3 公開接続先（VITE_S3_PUBLIC_URL または VITE_S3_ENDPOINT + VITE_S3_BUCKET）が不足しているため、公開モードは無効化されました。',
      },
    }
  }

  const config: ByosConfig = {
    ...getLocalDefaultByosConfig(),
    mode: 'remote',
    provider: 's3',
    s3Endpoint,
    s3Region: readEnvString(env, 'VITE_S3_REGION') || 'auto',
    s3Bucket,
    s3ForcePathStyle:
      readEnvString(env, 'VITE_S3_FORCE_PATH_STYLE') !== 'false',
    s3PublicUrl,
  }
  return {
    isConfigured: true,
    config,
    workspaceId,
    workspacesEnabled: enableWorkspacesFlag,
    warning: null,
  }
}
