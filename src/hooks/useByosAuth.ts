import { type ByosConfig, type OAuthToken } from '../byos'
import { createLocalizedError } from '../domain'

export interface PendingRemoteMigration {
  config: ByosConfig
  token: string
  remoteExists: boolean
  confirmingOverwrite: boolean
}

export interface TokenResolutionResult {
  token: string | null
  updatedSession: OAuthToken | null
  cleared: boolean
}

export interface SharedTokenResolver {
  resolve: (
    overrideResolveValidToken?: () => Promise<TokenResolutionResult>,
  ) => Promise<string | null>
  subscribe: (listener: (result: TokenResolutionResult) => void) => () => void
  invalidate: () => void
}

/**
 * 同時に走ったトークン解決（リフレッシュ含む）を 1 本の Promise に集約するリゾルバを生成する。
 */
export function createSharedTokenResolver(options?: {
  resolveValidToken?: () => Promise<TokenResolutionResult>
  onResolved?: (result: TokenResolutionResult) => void
}): SharedTokenResolver {
  let inFlight: Promise<string | null> | null = null
  let epoch = 0
  const listeners = new Set<(result: TokenResolutionResult) => void>()

  return {
    resolve(overrideResolveValidToken) {
      if (inFlight) {
        return inFlight
      }
      const execute = overrideResolveValidToken ?? options?.resolveValidToken
      if (!execute) {
        return Promise.reject(
          createLocalizedError({
            en: 'Token resolver is not configured',
            ja: 'トークン解決処理が設定されていません',
          }),
        )
      }
      const currentEpoch = epoch
      const promise = execute()
        .then((result) => {
          if (currentEpoch === epoch) {
            options?.onResolved?.(result)
            for (const listener of listeners) {
              listener(result)
            }
          }
          return result.token
        })
        .finally(() => {
          if (inFlight === promise) {
            inFlight = null
          }
        })
      inFlight = promise
      return promise
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    invalidate() {
      epoch += 1
      inFlight = null
    },
  }
}

const sharedTokenResolvers = new Map<string, SharedTokenResolver>()

export function getTokenResolverScopeKey(config: ByosConfig): string {
  if (config.mode !== 'remote') {
    return 'local'
  }
  if (config.provider === 's3') {
    const hostKey = config.s3Endpoint || config.s3PublicUrl
    return `s3:${hostKey}:${config.s3Bucket}:${config.s3AccessKeyId}`
  }
  return `gitlab:${config.gitlabUrl}:${config.clientId}`
}

export function getSharedTokenResolver(scopeKey: string): SharedTokenResolver {
  let resolver = sharedTokenResolvers.get(scopeKey)
  if (!resolver) {
    resolver = createSharedTokenResolver()
    sharedTokenResolvers.set(scopeKey, resolver)
  }
  return resolver
}

export function resetSharedTokenResolversForTest(): void {
  for (const resolver of sharedTokenResolvers.values()) {
    resolver.invalidate()
  }
  sharedTokenResolvers.clear()
}
