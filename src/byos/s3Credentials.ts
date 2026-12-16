import { hasS3Credentials, type ByosConfig } from './config'

interface StoredS3Credential {
  accessKeyId: string
  secretAccessKey: string
}

const S3_CREDENTIALS_MAP_KEY = 'fragmenta_byos_s3_credentials_v1'

function getS3HostKey(
  config: Pick<ByosConfig, 's3Endpoint' | 's3PublicUrl'>,
): string {
  return (
    config.s3Endpoint.trim().replace(/\/+$/, '') ||
    config.s3PublicUrl.trim().replace(/\/+$/, '')
  )
}

function buildEndpointAccessKeyScope(
  endpoint: string,
  accessKeyId: string,
): string {
  return `endpoint:${endpoint}::key:${accessKeyId.trim()}`
}

function buildEndpointBucketScope(endpoint: string, bucket: string): string {
  return `endpoint:${endpoint}::bucket:${bucket.trim()}`
}

function readCredentialsMap(): Record<string, StoredS3Credential> {
  try {
    if (typeof localStorage === 'undefined') return {}
    const raw = localStorage.getItem(S3_CREDENTIALS_MAP_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    return parsed as Record<string, StoredS3Credential>
  } catch {
    return {}
  }
}

function writeCredentialsMap(map: Record<string, StoredS3Credential>): void {
  try {
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(S3_CREDENTIALS_MAP_KEY, JSON.stringify(map))
  } catch {
    // ignore
  }
}

/**
 * 入力された S3 認証情報を接続先・アクセスキー単位でキャッシュする。
 */
export function saveReusableS3Credentials(config: ByosConfig): void {
  if (config.provider !== 's3' || !hasS3Credentials(config)) {
    return
  }
  const hostKey = getS3HostKey(config)
  if (!hostKey) return

  const cred: StoredS3Credential = {
    accessKeyId: config.s3AccessKeyId.trim(),
    secretAccessKey: config.s3SecretAccessKey.trim(),
  }
  const map = readCredentialsMap()
  map[buildEndpointAccessKeyScope(hostKey, cred.accessKeyId)] = cred
  const bucket = config.s3Bucket.trim()
  if (bucket) {
    map[buildEndpointBucketScope(hostKey, bucket)] = cred
  }
  writeCredentialsMap(map)
}

/**
 * 認証情報が空欄の S3 設定に対し、同じ接続先または同一アクセスキーの保存済み認証情報を補完する。
 */
export function resolveReusableS3Credentials(config: ByosConfig): ByosConfig {
  if (config.mode !== 'remote' || config.provider !== 's3') {
    return config
  }
  if (hasS3Credentials(config)) {
    return config
  }
  const hostKey = getS3HostKey(config)
  if (!hostKey) {
    return config
  }

  const map = readCredentialsMap()
  const accessKeyId = config.s3AccessKeyId.trim()
  if (accessKeyId) {
    const matched = map[buildEndpointAccessKeyScope(hostKey, accessKeyId)]
    if (matched?.secretAccessKey) {
      return {
        ...config,
        s3AccessKeyId: accessKeyId,
        s3SecretAccessKey: matched.secretAccessKey,
      }
    }
    return config
  }

  const bucket = config.s3Bucket.trim()
  if (bucket) {
    const matched = map[buildEndpointBucketScope(hostKey, bucket)]
    if (matched?.accessKeyId && matched?.secretAccessKey) {
      return {
        ...config,
        s3AccessKeyId: matched.accessKeyId,
        s3SecretAccessKey: matched.secretAccessKey,
      }
    }
  }

  return config
}

/**
 * 指定 S3 設定に対応するキャッシュ済み認証情報を削除する。
 */
export function clearReusableS3Credentials(config: ByosConfig): void {
  const hostKey = getS3HostKey(config)
  if (!hostKey) return

  const map = readCredentialsMap()
  let changed = false
  const accessKeyId = config.s3AccessKeyId.trim()
  if (accessKeyId) {
    const keyScope = buildEndpointAccessKeyScope(hostKey, accessKeyId)
    if (keyScope in map) {
      delete map[keyScope]
      changed = true
    }
  }
  const bucket = config.s3Bucket.trim()
  if (bucket) {
    const bucketScope = buildEndpointBucketScope(hostKey, bucket)
    if (bucketScope in map) {
      delete map[bucketScope]
      changed = true
    }
  }
  if (changed) {
    writeCredentialsMap(map)
  }
}
