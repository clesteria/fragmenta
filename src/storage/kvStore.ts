import { invokeTauri } from './runtime'

export interface KvBackend {
  loadAll(): Promise<{ settings: string; credentials: string }>
  saveSettings(content: string): Promise<void>
  saveCredentials(content: string): Promise<void>
}

export interface KvStorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

const WORKSPACES_KEY = 'fragmenta_workspaces_v1'
const BYOS_CONFIG_KEY = 'fragmenta_byos_config_v1'

const CREDENTIAL_KEYS = new Set<string>([
  'fragmenta_byos_s3_credentials_v1',
  'fragmenta_byos_oauth_tokens_v1',
  'fragmenta_byos_oauth_token_v1',
])

/**
 * public/theme-init.js が同期参照するため、Tauri 版でも localStorage へ
 * ベストエフォートでミラー同期する非機密テーマ関連キー。
 */
const THEME_MIRROR_KEYS = new Set<string>([
  'fragmenta_theme_v1',
  'fragmenta_accent_v1',
])

interface CredentialsEnvelope {
  keys?: Record<string, string>
  workspaceSecrets?: Record<string, string>
  byosConfigSecret?: string
}

interface ParsedSettingsState {
  settingsMap: Map<string, string>
  credentialsMap: Map<string, string>
  workspaceSecrets: Record<string, string>
  byosConfigSecret: string | null
}

const defaultTauriBackend: KvBackend = {
  loadAll: () =>
    invokeTauri<{ settings: string; credentials: string }>('kv_load_all'),
  saveSettings: (content) => invokeTauri<void>('kv_save_settings', { content }),
  saveCredentials: (content) =>
    invokeTauri<void>('kv_save_credentials', { content }),
}

let tauriMode = false
let hydrated = false
let backend: KvBackend = defaultTauriBackend
let memoryMap = new Map<string, string>()

let settingsWriteChain: Promise<void> = Promise.resolve()
let credentialsWriteChain: Promise<void> = Promise.resolve()
let settingsDirty = false
let credentialsDirty = false
let settingsFlushScheduled = false
let credentialsFlushScheduled = false

function safeParseJsonObject(raw: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>
    }
  } catch {
    // 破損 JSON は空オブジェクトとして扱う
  }
  return {}
}

function mirrorThemeKeyToLocalStorage(key: string, value: string | null): void {
  if (!THEME_MIRROR_KEYS.has(key)) return
  try {
    if (typeof localStorage === 'undefined') return
    if (value === null) {
      localStorage.removeItem(key)
    } else {
      localStorage.setItem(key, value)
    }
  } catch {
    // ミラー同期はベストエフォート
  }
}

function splitForPersistence(map: Map<string, string>): {
  settingsJson: string
  credentialsJson: string
} {
  const settingsObj: Record<string, string> = {}
  const credentialsKeys: Record<string, string> = {}
  const workspaceSecrets: Record<string, string> = {}
  let byosConfigSecret: string | undefined

  for (const [key, value] of map.entries()) {
    if (CREDENTIAL_KEYS.has(key)) {
      credentialsKeys[key] = value
      continue
    }

    if (key === WORKSPACES_KEY) {
      try {
        const parsed: unknown = JSON.parse(value)
        if (Array.isArray(parsed)) {
          const sanitized = parsed.map((item) => {
            if (!item || typeof item !== 'object') return item
            const ws = item as {
              id?: unknown
              byosConfig?: Record<string, unknown>
            }
            const secret =
              ws.byosConfig &&
              typeof ws.byosConfig.s3SecretAccessKey === 'string'
                ? ws.byosConfig.s3SecretAccessKey
                : ''
            if (typeof ws.id === 'string' && ws.id && secret) {
              workspaceSecrets[ws.id] = secret
            }
            if (!ws.byosConfig || typeof ws.byosConfig !== 'object') {
              return ws
            }
            return {
              ...ws,
              byosConfig: {
                ...ws.byosConfig,
                s3SecretAccessKey: '',
              },
            }
          })
          settingsObj[key] = JSON.stringify(sanitized)
          continue
        }
      } catch {
        // JSON パース失敗時はそのまま保存
      }
    }

    if (key === BYOS_CONFIG_KEY) {
      try {
        const parsed: unknown = JSON.parse(value)
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const cfg = parsed as Record<string, unknown>
          if (
            typeof cfg.s3SecretAccessKey === 'string' &&
            cfg.s3SecretAccessKey
          ) {
            byosConfigSecret = cfg.s3SecretAccessKey
          }
          settingsObj[key] = JSON.stringify({
            ...cfg,
            s3SecretAccessKey: '',
          })
          continue
        }
      } catch {
        // JSON パース失敗時はそのまま保存
      }
    }

    settingsObj[key] = value
  }

  const credentialsEnvelope: CredentialsEnvelope = {
    keys: credentialsKeys,
    ...(Object.keys(workspaceSecrets).length > 0 ? { workspaceSecrets } : {}),
    ...(byosConfigSecret ? { byosConfigSecret } : {}),
  }

  return {
    settingsJson: JSON.stringify(settingsObj),
    credentialsJson: JSON.stringify(credentialsEnvelope),
  }
}

function mergeHydratedState(
  settingsRaw: string,
  credentialsRaw: string,
): Map<string, string> {
  const settingsObj = safeParseJsonObject(settingsRaw)
  const credentialsObj = safeParseJsonObject(credentialsRaw)
  const parsedState: ParsedSettingsState = {
    settingsMap: new Map(),
    credentialsMap: new Map(),
    workspaceSecrets: {},
    byosConfigSecret: null,
  }

  for (const [k, v] of Object.entries(settingsObj)) {
    if (typeof v === 'string') {
      parsedState.settingsMap.set(k, v)
    }
  }

  const rawCredKeys = credentialsObj.keys
  if (
    rawCredKeys &&
    typeof rawCredKeys === 'object' &&
    !Array.isArray(rawCredKeys)
  ) {
    for (const [k, v] of Object.entries(
      rawCredKeys as Record<string, unknown>,
    )) {
      if (typeof v === 'string') {
        parsedState.credentialsMap.set(k, v)
      }
    }
  }

  const rawWsSecrets = credentialsObj.workspaceSecrets
  if (
    rawWsSecrets &&
    typeof rawWsSecrets === 'object' &&
    !Array.isArray(rawWsSecrets)
  ) {
    for (const [wsId, secret] of Object.entries(
      rawWsSecrets as Record<string, unknown>,
    )) {
      if (typeof secret === 'string' && secret) {
        parsedState.workspaceSecrets[wsId] = secret
      }
    }
  }

  if (
    typeof credentialsObj.byosConfigSecret === 'string' &&
    credentialsObj.byosConfigSecret
  ) {
    parsedState.byosConfigSecret = credentialsObj.byosConfigSecret
  }

  const merged = new Map<string, string>(parsedState.settingsMap)
  for (const [k, v] of parsedState.credentialsMap.entries()) {
    merged.set(k, v)
  }

  const wsRaw = merged.get(WORKSPACES_KEY)
  if (wsRaw && Object.keys(parsedState.workspaceSecrets).length > 0) {
    try {
      const parsed: unknown = JSON.parse(wsRaw)
      if (Array.isArray(parsed)) {
        const rehydrated = parsed.map((item) => {
          if (!item || typeof item !== 'object') return item
          const ws = item as {
            id?: unknown
            byosConfig?: Record<string, unknown>
          }
          if (typeof ws.id !== 'string') return ws
          const secret = parsedState.workspaceSecrets[ws.id]
          if (!secret || !ws.byosConfig || typeof ws.byosConfig !== 'object') {
            return ws
          }
          return {
            ...ws,
            byosConfig: {
              ...ws.byosConfig,
              s3SecretAccessKey:
                typeof ws.byosConfig.s3SecretAccessKey === 'string' &&
                ws.byosConfig.s3SecretAccessKey
                  ? ws.byosConfig.s3SecretAccessKey
                  : secret,
            },
          }
        })
        merged.set(WORKSPACES_KEY, JSON.stringify(rehydrated))
      }
    } catch {
      // 破損時はそのまま残す
    }
  }

  const cfgRaw = merged.get(BYOS_CONFIG_KEY)
  if (cfgRaw && parsedState.byosConfigSecret) {
    try {
      const parsed: unknown = JSON.parse(cfgRaw)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const cfg = parsed as Record<string, unknown>
        if (!cfg.s3SecretAccessKey) {
          merged.set(
            BYOS_CONFIG_KEY,
            JSON.stringify({
              ...cfg,
              s3SecretAccessKey: parsedState.byosConfigSecret,
            }),
          )
        }
      }
    } catch {
      // 破損時はそのまま残す
    }
  }

  return merged
}

function scheduleSettingsFlush(): void {
  settingsDirty = true
  if (settingsFlushScheduled) return
  settingsFlushScheduled = true
  queueMicrotask(() => {
    settingsFlushScheduled = false
    if (!settingsDirty) return
    settingsDirty = false
    const { settingsJson } = splitForPersistence(memoryMap)
    settingsWriteChain = settingsWriteChain
      .then(() => backend.saveSettings(settingsJson))
      .catch(() => {
        // 永続化失敗時はインメモリ値を保持し、次回の書き込みで再試行する
      })
  })
}

function scheduleCredentialsFlush(): void {
  credentialsDirty = true
  if (credentialsFlushScheduled) return
  credentialsFlushScheduled = true
  queueMicrotask(() => {
    credentialsFlushScheduled = false
    if (!credentialsDirty) return
    credentialsDirty = false
    const { credentialsJson } = splitForPersistence(memoryMap)
    credentialsWriteChain = credentialsWriteChain
      .then(() => backend.saveCredentials(credentialsJson))
      .catch(() => {
        // 永続化失敗時はインメモリ値を保持し、次回の書き込みで再試行する
      })
  })
}

function schedulePersistForKey(key: string): void {
  if (CREDENTIAL_KEYS.has(key)) {
    scheduleCredentialsFlush()
    return
  }
  scheduleSettingsFlush()
  if (key === WORKSPACES_KEY || key === BYOS_CONFIG_KEY) {
    scheduleCredentialsFlush()
  }
}

/**
 * Tauri 起動時に settings.json / credentials.json をインメモリ Map へハイドレートする。
 * Web 実行時は何もしない。
 */
export async function hydrateKvStore(customBackend?: KvBackend): Promise<void> {
  if (import.meta.env.VITE_TAURI !== 'true') {
    tauriMode = false
    hydrated = true
    return
  }
  backend = customBackend ?? defaultTauriBackend
  tauriMode = true
  try {
    const payload = await backend.loadAll()
    memoryMap = mergeHydratedState(payload.settings, payload.credentials)
  } catch {
    memoryMap = new Map()
  }
  hydrated = true
  for (const key of THEME_MIRROR_KEYS) {
    mirrorThemeKeyToLocalStorage(key, memoryMap.get(key) ?? null)
  }
}

/**
 * 保留中の非同期書き出しをすべて完了させる（テスト・終了処理向け）。
 */
export async function flushKvStore(): Promise<void> {
  await Promise.resolve()
  await Promise.all([settingsWriteChain, credentialsWriteChain])
}

/**
 * テスト用に kvStore の内部状態を初期化する。
 */
export function resetKvStoreForTest(): void {
  tauriMode = false
  hydrated = false
  backend = defaultTauriBackend
  memoryMap = new Map()
  settingsWriteChain = Promise.resolve()
  credentialsWriteChain = Promise.resolve()
  settingsDirty = false
  credentialsDirty = false
  settingsFlushScheduled = false
  credentialsFlushScheduled = false
}

export function isKvStoreHydrated(): boolean {
  return hydrated
}

export function isKvStoreTauriMode(): boolean {
  return tauriMode
}

/**
 * 同期 KV ストア。
 * Web 版は localStorage へ直接委譲し、Tauri 版はハイドレート済みインメモリ Map と
 * 直列化した非同期ファイル書き出しを使用する。
 */
export const kvStore: KvStorageLike = {
  getItem(key: string): string | null {
    if (import.meta.env.VITE_TAURI === 'true' && tauriMode) {
      return memoryMap.get(key) ?? null
    }
    try {
      if (typeof localStorage === 'undefined') return null
      return localStorage.getItem(key)
    } catch {
      return null
    }
  },
  setItem(key: string, value: string): void {
    if (import.meta.env.VITE_TAURI === 'true' && tauriMode) {
      memoryMap.set(key, value)
      mirrorThemeKeyToLocalStorage(key, value)
      schedulePersistForKey(key)
      return
    }
    if (typeof localStorage === 'undefined') return
    localStorage.setItem(key, value)
  },
  removeItem(key: string): void {
    if (import.meta.env.VITE_TAURI === 'true' && tauriMode) {
      memoryMap.delete(key)
      mirrorThemeKeyToLocalStorage(key, null)
      schedulePersistForKey(key)
      return
    }
    try {
      if (typeof localStorage === 'undefined') return
      localStorage.removeItem(key)
    } catch {
      // ignore
    }
  },
}
