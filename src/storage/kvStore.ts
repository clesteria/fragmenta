import { invokeTauri } from './runtime'
import {
  mergeAndPersistSettings,
  type ExternalSettingsAppliedEvent,
  type SettingsConflictChoice,
  type SettingsWorkspaceConflict,
} from './settingsMerge'
import {
  ACTIVE_WORKSPACE_KEY,
  CREDENTIAL_KEYS,
  deepClone,
  formatSettingsJson,
  formatStateJson,
  hydrateLegacyFlatState,
  hydrateStructuredState,
  isLegacyFlatSettings,
  isPlainObject,
  LOCALE_KEY,
  parseWorkspacePrefsKey,
  safeParseJsonObject,
  splitForPersistence,
  THEME_KEY,
  tryParseJson,
  WORKSPACES_KEY,
  type StructuredSettingsFile,
} from './settingsSchema'

export interface KvLoadPayload {
  settings: string
  state: string
  credentials: string
}

export interface KvBackend {
  loadAll(): Promise<KvLoadPayload>
  readSettings(): Promise<string>
  saveSettings(content: string): Promise<void>
  saveState(content: string): Promise<void>
  saveCredentials(content: string): Promise<void>
}

export interface KvStorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/**
 * public/theme-init.js が同期参照するため、Tauri 版でも localStorage へ
 * ベストエフォートでミラー同期する非機密テーマ関連キー。
 */
const THEME_MIRROR_KEYS = new Set<string>(['fragmenta_theme_v1'])

const defaultTauriBackend: KvBackend = {
  loadAll: () => invokeTauri<KvLoadPayload>('kv_load_all'),
  readSettings: () => invokeTauri<string>('kv_read_settings'),
  saveSettings: (content) => invokeTauri<void>('kv_save_settings', { content }),
  saveState: (content) => invokeTauri<void>('kv_save_state', { content }),
  saveCredentials: (content) =>
    invokeTauri<void>('kv_save_credentials', { content }),
}

let tauriMode = false
let hydrated = false
let backend: KvBackend = defaultTauriBackend
let memoryMap = new Map<string, string>()

let baselineSettings: StructuredSettingsFile | null = null
let settingsCorrupted = false
let conflictResolver:
  | ((conflict: SettingsWorkspaceConflict) => Promise<SettingsConflictChoice>)
  | null = null
const corruptionListeners = new Set<(corrupted: boolean) => void>()
const externalAppliedListeners = new Set<
  (event: ExternalSettingsAppliedEvent) => void
>()

let settingsWriteChain: Promise<void> = Promise.resolve()
let stateWriteChain: Promise<void> = Promise.resolve()
let credentialsWriteChain: Promise<void> = Promise.resolve()
let settingsDirty = false
let stateDirty = false
let credentialsDirty = false
let settingsFlushScheduled = false
let stateFlushScheduled = false
let credentialsFlushScheduled = false
let reloadInFlight: Promise<void> | null = null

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

function setSettingsCorrupted(next: boolean): void {
  if (settingsCorrupted === next) return
  settingsCorrupted = next
  for (const listener of corruptionListeners) {
    listener(next)
  }
}

function emitExternalApplied(event: ExternalSettingsAppliedEvent): void {
  for (const listener of externalAppliedListeners) {
    listener(event)
  }
}

function runMergeAndPersistSettings(options?: {
  mode?: 'save' | 'reload'
}): Promise<void> {
  return mergeAndPersistSettings(
    {
      memoryMap,
      baselineSettings,
      setBaselineSettings: (next) => {
        baselineSettings = next
      },
      settingsCorrupted,
      setSettingsCorrupted,
      conflictResolver,
      readSettings: () => backend.readSettings(),
      saveSettings: (content) => backend.saveSettings(content),
      mirrorThemeKeyToLocalStorage,
      emitExternalApplied,
    },
    options,
  )
}

function scheduleSettingsFlush(): void {
  settingsDirty = true
  if (settingsFlushScheduled) return
  settingsFlushScheduled = true
  queueMicrotask(() => {
    settingsFlushScheduled = false
    if (!settingsDirty) return
    settingsDirty = false
    settingsWriteChain = settingsWriteChain
      .then(() => runMergeAndPersistSettings())
      .catch(() => {
        // 永続化失敗時はインメモリ値を保持し、次回の書き込みで再試行する
      })
  })
}

function scheduleStateFlush(): void {
  stateDirty = true
  if (stateFlushScheduled) return
  stateFlushScheduled = true
  queueMicrotask(() => {
    stateFlushScheduled = false
    if (!stateDirty) return
    stateDirty = false
    const { state } = splitForPersistence(memoryMap)
    const content = formatStateJson(state)
    stateWriteChain = stateWriteChain
      .then(() => backend.saveState(content))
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
    const { credentials } = splitForPersistence(memoryMap)
    const content = JSON.stringify(credentials)
    credentialsWriteChain = credentialsWriteChain
      .then(() => backend.saveCredentials(content))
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
  if (key === THEME_KEY || key === LOCALE_KEY) {
    scheduleSettingsFlush()
    return
  }
  if (key === ACTIVE_WORKSPACE_KEY) {
    scheduleStateFlush()
    return
  }
  if (key === WORKSPACES_KEY) {
    scheduleSettingsFlush()
    scheduleStateFlush()
    scheduleCredentialsFlush()
    return
  }
  if (parseWorkspacePrefsKey(key)) {
    scheduleSettingsFlush()
    scheduleStateFlush()
    return
  }
  scheduleStateFlush()
}

/**
 * 外部変更競合時のユーザー確認リゾルバを登録する。
 */
export function setSettingsConflictResolver(
  resolver:
    | ((conflict: SettingsWorkspaceConflict) => Promise<SettingsConflictChoice>)
    | null,
): void {
  conflictResolver = resolver
}

/**
 * settings.json 破損状態の通知リスナーを登録する。
 * 登録時に既に破損している場合は即座に通知する。
 */
export function onSettingsCorruption(
  listener: (corrupted: boolean) => void,
): () => void {
  corruptionListeners.add(listener)
  if (settingsCorrupted) {
    listener(true)
  }
  return () => {
    corruptionListeners.delete(listener)
  }
}

/**
 * 保存時再読込によってディスク側の設定がアプリへ反映された際のリスナーを登録する。
 */
export function onExternalSettingsApplied(
  listener: (event: ExternalSettingsAppliedEvent) => void,
): () => void {
  externalAppliedListeners.add(listener)
  return () => {
    externalAppliedListeners.delete(listener)
  }
}

export function isSettingsFileCorrupted(): boolean {
  return settingsCorrupted
}

/**
 * ウィンドウフォーカス復帰時にディスク上の settings.json を再読込し、
 * 3-way マージと破損状態の自動復帰を行う。
 */
export function reloadSettingsFromDisk(): Promise<void> {
  if (import.meta.env.VITE_TAURI !== 'true' || !tauriMode || !hydrated) {
    return Promise.resolve()
  }
  if (reloadInFlight) {
    return reloadInFlight
  }
  const task = settingsWriteChain
    .then(() => runMergeAndPersistSettings({ mode: 'reload' }))
    .catch(() => {
      // 読み込み失敗時は既存状態を維持し、次回の復帰・保存で再試行する
    })
    .finally(() => {
      if (reloadInFlight === task) {
        reloadInFlight = null
      }
    })
  reloadInFlight = task
  settingsWriteChain = task
  return task
}

/**
 * Tauri 起動時に settings.json / state.json / credentials.json をインメモリ Map へハイドレートする。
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
  settingsCorrupted = false
  baselineSettings = null

  try {
    const payload = await backend.loadAll()
    const settingsParsed = tryParseJson(payload.settings)
    if (!settingsParsed.ok || !isPlainObject(settingsParsed.value)) {
      setSettingsCorrupted(true)
      const stateObj = safeParseJsonObject(payload.state)
      const credentialsObj = safeParseJsonObject(payload.credentials)
      memoryMap = hydrateStructuredState({}, stateObj, credentialsObj).map
    } else {
      const settingsObj = settingsParsed.value
      const stateObj = safeParseJsonObject(payload.state)
      const credentialsObj = safeParseJsonObject(payload.credentials)

      if (isLegacyFlatSettings(settingsObj)) {
        memoryMap = hydrateLegacyFlatState(settingsObj, credentialsObj)
        const next = splitForPersistence(memoryMap)
        await Promise.all([
          backend.saveSettings(formatSettingsJson(next.settings)),
          backend.saveState(formatStateJson(next.state)),
          backend.saveCredentials(JSON.stringify(next.credentials)),
        ])
        baselineSettings = deepClone(next.settings)
      } else {
        const result = hydrateStructuredState(
          settingsObj,
          stateObj,
          credentialsObj,
        )
        memoryMap = result.map
        baselineSettings = result.baseline
      }
    }
  } catch {
    memoryMap = new Map()
    baselineSettings = { schemaVersion: 1 }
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
  await Promise.all([
    settingsWriteChain,
    stateWriteChain,
    credentialsWriteChain,
  ])
}

/**
 * テスト用に kvStore の内部状態を初期化する。
 */
export function resetKvStoreForTest(): void {
  tauriMode = false
  hydrated = false
  backend = defaultTauriBackend
  memoryMap = new Map()
  baselineSettings = null
  settingsCorrupted = false
  conflictResolver = null
  corruptionListeners.clear()
  externalAppliedListeners.clear()
  settingsWriteChain = Promise.resolve()
  stateWriteChain = Promise.resolve()
  credentialsWriteChain = Promise.resolve()
  settingsDirty = false
  stateDirty = false
  credentialsDirty = false
  settingsFlushScheduled = false
  stateFlushScheduled = false
  credentialsFlushScheduled = false
  reloadInFlight = null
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
