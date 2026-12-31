import { invokeTauri } from './runtime'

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

export type SettingsConflictChoice = 'keep-app' | 'use-file' | 'cancel'

export interface SettingsWorkspaceConflict {
  workspaceId: string
  workspaceName: string
  changedFields: string[]
}

export interface ExternalSettingsAppliedEvent {
  theme?: string
  locale?: string
  workspacesChanged: boolean
  changedPrefsWorkspaceIds: string[]
}

const WORKSPACES_KEY = 'fragmenta_workspaces_v1'
const ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'
const THEME_KEY = 'fragmenta_theme_v1'
const LOCALE_KEY = 'fragmenta_locale_v1'
const WORKSPACE_PREFS_PREFIX = 'fragmenta_workspace_prefs_'
const WORKSPACE_PREFS_SUFFIX = '_v1'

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

const WORKSPACE_DEF_FIELDS = [
  'name',
  'icon',
  'accent',
  'showNoteDate',
  'noteDateFormat',
  'focusNoteDateFormat',
  'readOnlySortBy',
  'byosConfig',
] as const

const SHARED_PREF_FIELDS = ['bundleChains', 'layoutMode'] as const
const LOCAL_PREF_FIELDS = ['sortBy', 'autoSync'] as const

const GITLAB_PUBLIC_CONFIG_FIELDS = [
  'mode',
  'provider',
  'gitlabUrl',
  'projectId',
  'branch',
  'clientId',
] as const

const S3_PUBLIC_CONFIG_FIELDS = [
  'mode',
  'provider',
  's3Endpoint',
  's3Region',
  's3Bucket',
  's3ForcePathStyle',
  's3PublicUrl',
] as const

interface WorkspaceCredentialSecrets {
  s3AccessKeyId?: string
  s3SecretAccessKey?: string
}

interface CredentialsEnvelope {
  keys?: Record<string, string>
  workspaceSecrets?: Record<string, WorkspaceCredentialSecrets>
}

interface SharedPreferences {
  bundleChains?: boolean
  layoutMode?: string
}

interface StructuredWorkspaceEntry {
  id: string
  name: string
  icon?: string
  accent?: string
  showNoteDate?: boolean
  noteDateFormat?: string
  focusNoteDateFormat?: string
  readOnlySortBy?: string
  byosConfig?: Record<string, unknown>
  preferences?: SharedPreferences
}

interface StructuredSettingsFile {
  schemaVersion: 1
  theme?: string
  locale?: string
  workspaces?: StructuredWorkspaceEntry[]
}

interface WorkspaceLocalState {
  sortBy?: string
  autoSync?: boolean
  remoteMetaSynced?: boolean
  updatedAt?: string
}

interface StructuredStateFile {
  schemaVersion: 1
  activeWorkspaceId?: string
  workspaceOrder?: string[]
  localWorkspaces?: StructuredWorkspaceEntry[]
  workspaceStates?: Record<string, WorkspaceLocalState>
  extraKeys?: Record<string, string>
}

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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function tryParseJson(
  raw: string,
): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) }
  } catch {
    return { ok: false }
  }
}

function safeParseJsonObject(raw: string): Record<string, unknown> {
  const res = tryParseJson(raw)
  return res.ok && isPlainObject(res.value) ? res.value : {}
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`
  }
  if (isPlainObject(value)) {
    const keys = Object.keys(value).sort()
    return `{${keys
      .map((k) => `${JSON.stringify(k)}:${stableStringify(value[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

function deepEqual(a: unknown, b: unknown): boolean {
  return stableStringify(a) === stableStringify(b)
}

function formatSettingsJson(obj: StructuredSettingsFile): string {
  const ordered: Record<string, unknown> = { schemaVersion: 1 }
  if (typeof obj.theme === 'string') ordered.theme = obj.theme
  if (typeof obj.locale === 'string') ordered.locale = obj.locale
  if (Array.isArray(obj.workspaces)) {
    ordered.workspaces = obj.workspaces.map(orderWorkspaceEntry)
  }
  return `${JSON.stringify(ordered, null, 2)}\n`
}

function formatStateJson(obj: StructuredStateFile): string {
  return `${JSON.stringify(obj, null, 2)}\n`
}

function workspacePrefsKey(workspaceId: string): string {
  return `${WORKSPACE_PREFS_PREFIX}${workspaceId}${WORKSPACE_PREFS_SUFFIX}`
}

function parseWorkspacePrefsKey(key: string): string | null {
  if (
    !key.startsWith(WORKSPACE_PREFS_PREFIX) ||
    !key.endsWith(WORKSPACE_PREFS_SUFFIX)
  ) {
    return null
  }
  const id = key.slice(
    WORKSPACE_PREFS_PREFIX.length,
    key.length - WORKSPACE_PREFS_SUFFIX.length,
  )
  return id ? id : null
}

function buildDefaultSyncFilePath(workspaceId: string): string {
  return `${workspaceId}/notes.json`
}

function sanitizePublicByosConfig(
  rawConfig: unknown,
): Record<string, unknown> | undefined {
  if (!isPlainObject(rawConfig)) return undefined
  if (rawConfig.mode !== 'remote') return undefined
  const provider = rawConfig.provider === 's3' ? 's3' : 'gitlab'
  const fields =
    provider === 's3' ? S3_PUBLIC_CONFIG_FIELDS : GITLAB_PUBLIC_CONFIG_FIELDS
  const out: Record<string, unknown> = {}
  for (const field of fields) {
    if (field === 'mode') {
      out.mode = 'remote'
      continue
    }
    if (field === 'provider') {
      out.provider = provider
      continue
    }
    const val = rawConfig[field]
    if (val !== undefined && val !== '') {
      out[field] = val
    } else if (field === 's3ForcePathStyle' && typeof val === 'boolean') {
      out[field] = val
    }
  }
  return out
}

function extractSharedPreferences(
  rawPrefs: unknown,
): SharedPreferences | undefined {
  if (!isPlainObject(rawPrefs)) return undefined
  const out: SharedPreferences = {}
  if (typeof rawPrefs.bundleChains === 'boolean') {
    out.bundleChains = rawPrefs.bundleChains
  }
  if (typeof rawPrefs.layoutMode === 'string' && rawPrefs.layoutMode) {
    out.layoutMode = rawPrefs.layoutMode
  }
  return Object.keys(out).length > 0 ? out : undefined
}

function orderWorkspaceEntry(
  entry: StructuredWorkspaceEntry,
): Record<string, unknown> {
  const ordered: Record<string, unknown> = {
    id: entry.id,
    name: entry.name,
  }
  for (const field of WORKSPACE_DEF_FIELDS) {
    if (field === 'name') continue
    if (entry[field] !== undefined) {
      ordered[field] = entry[field]
    }
  }
  if (entry.preferences && Object.keys(entry.preferences).length > 0) {
    const prefs: Record<string, unknown> = {}
    for (const p of SHARED_PREF_FIELDS) {
      if (entry.preferences[p] !== undefined) {
        prefs[p] = entry.preferences[p]
      }
    }
    if (Object.keys(prefs).length > 0) {
      ordered.preferences = prefs
    }
  }
  return ordered
}

function buildWorkspaceEntry(
  rawWs: Record<string, unknown>,
  rawPrefs: unknown,
): StructuredWorkspaceEntry | null {
  if (typeof rawWs.id !== 'string' || !rawWs.id.trim()) return null
  if (typeof rawWs.name !== 'string' || !rawWs.name.trim()) return null
  const entry: StructuredWorkspaceEntry = {
    id: rawWs.id.trim(),
    name: rawWs.name.trim(),
  }
  if (typeof rawWs.icon === 'string' && rawWs.icon) entry.icon = rawWs.icon
  if (typeof rawWs.accent === 'string' && rawWs.accent)
    entry.accent = rawWs.accent
  if (typeof rawWs.showNoteDate === 'boolean') {
    entry.showNoteDate = rawWs.showNoteDate
  }
  if (typeof rawWs.noteDateFormat === 'string' && rawWs.noteDateFormat) {
    entry.noteDateFormat = rawWs.noteDateFormat
  }
  if (
    typeof rawWs.focusNoteDateFormat === 'string' &&
    rawWs.focusNoteDateFormat
  ) {
    entry.focusNoteDateFormat = rawWs.focusNoteDateFormat
  }
  if (typeof rawWs.readOnlySortBy === 'string' && rawWs.readOnlySortBy) {
    entry.readOnlySortBy = rawWs.readOnlySortBy
  }
  const publicConfig = sanitizePublicByosConfig(rawWs.byosConfig)
  if (publicConfig) {
    entry.byosConfig = publicConfig
  }
  const prefs = extractSharedPreferences(rawPrefs)
  if (prefs) {
    entry.preferences = prefs
  }
  return entry
}

function isRemoteWorkspace(rawWs: Record<string, unknown>): boolean {
  return isPlainObject(rawWs.byosConfig) && rawWs.byosConfig.mode === 'remote'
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

function normalizeWorkspaceEntry(
  raw: unknown,
): StructuredWorkspaceEntry | null {
  if (!isPlainObject(raw)) return null
  return buildWorkspaceEntry(raw, raw.preferences)
}

function normalizeSettingsObject(
  raw: Record<string, unknown>,
): StructuredSettingsFile {
  const normalized: StructuredSettingsFile = { schemaVersion: 1 }
  if (typeof raw.theme === 'string') normalized.theme = raw.theme
  if (typeof raw.locale === 'string') normalized.locale = raw.locale
  if (Array.isArray(raw.workspaces)) {
    const workspaces: StructuredWorkspaceEntry[] = []
    for (const item of raw.workspaces) {
      const entry = normalizeWorkspaceEntry(item)
      if (entry) {
        workspaces.push(entry)
      }
    }
    normalized.workspaces = workspaces
  }
  return normalized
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

function isLegacyFlatSettings(obj: Record<string, unknown>): boolean {
  if (obj.schemaVersion === 1) return false
  return Object.keys(obj).some((k) => k.startsWith('fragmenta_'))
}

function splitForPersistence(map: Map<string, string>): {
  settings: StructuredSettingsFile
  state: StructuredStateFile
  credentials: CredentialsEnvelope
} {
  const settings: StructuredSettingsFile = { schemaVersion: 1 }
  const theme = map.get(THEME_KEY)
  if (theme) settings.theme = theme
  const locale = map.get(LOCALE_KEY)
  if (locale) settings.locale = locale

  const state: StructuredStateFile = { schemaVersion: 1 }
  const activeWorkspaceId = map.get(ACTIVE_WORKSPACE_KEY)
  if (activeWorkspaceId) state.activeWorkspaceId = activeWorkspaceId

  const credentialsKeys: Record<string, string> = {}
  const workspaceSecrets: Record<string, WorkspaceCredentialSecrets> = {}
  const workspaceStates: Record<string, WorkspaceLocalState> = {}
  const extraKeys: Record<string, string> = {}

  const rawPrefsById = new Map<string, Record<string, unknown>>()
  for (const [key, value] of map.entries()) {
    if (CREDENTIAL_KEYS.has(key)) {
      credentialsKeys[key] = value
      continue
    }
    if (
      key === THEME_KEY ||
      key === LOCALE_KEY ||
      key === ACTIVE_WORKSPACE_KEY ||
      key === WORKSPACES_KEY
    ) {
      continue
    }
    const wsIdFromPrefs = parseWorkspacePrefsKey(key)
    if (wsIdFromPrefs) {
      const parsedPrefs = safeParseJsonObject(value)
      rawPrefsById.set(wsIdFromPrefs, parsedPrefs)
      const localState = workspaceStates[wsIdFromPrefs] ?? {}
      if (typeof parsedPrefs.sortBy === 'string' && parsedPrefs.sortBy) {
        localState.sortBy = parsedPrefs.sortBy
      }
      if (typeof parsedPrefs.autoSync === 'boolean') {
        localState.autoSync = parsedPrefs.autoSync
      }
      if (Object.keys(localState).length > 0) {
        workspaceStates[wsIdFromPrefs] = localState
      }
      continue
    }
    extraKeys[key] = value
  }

  const remoteWorkspaces: StructuredWorkspaceEntry[] = []
  const localWorkspaces: StructuredWorkspaceEntry[] = []
  const workspaceOrder: string[] = []

  const wsRaw = map.get(WORKSPACES_KEY)
  if (wsRaw) {
    const parsedWs = tryParseJson(wsRaw)
    if (parsedWs.ok && Array.isArray(parsedWs.value)) {
      for (const item of parsedWs.value) {
        if (!isPlainObject(item)) continue
        const wsId = typeof item.id === 'string' ? item.id.trim() : ''
        if (!wsId) continue
        workspaceOrder.push(wsId)

        if (isPlainObject(item.byosConfig)) {
          const accessKeyId =
            typeof item.byosConfig.s3AccessKeyId === 'string'
              ? item.byosConfig.s3AccessKeyId
              : ''
          const secretAccessKey =
            typeof item.byosConfig.s3SecretAccessKey === 'string'
              ? item.byosConfig.s3SecretAccessKey
              : ''
          if (accessKeyId || secretAccessKey) {
            workspaceSecrets[wsId] = {
              ...(accessKeyId ? { s3AccessKeyId: accessKeyId } : {}),
              ...(secretAccessKey
                ? { s3SecretAccessKey: secretAccessKey }
                : {}),
            }
          }
        }

        const localState = workspaceStates[wsId] ?? {}
        if (typeof item.remoteMetaSynced === 'boolean') {
          localState.remoteMetaSynced = item.remoteMetaSynced
        }
        if (typeof item.updatedAt === 'string' && item.updatedAt) {
          localState.updatedAt = item.updatedAt
        }
        if (Object.keys(localState).length > 0) {
          workspaceStates[wsId] = localState
        }

        const entry = buildWorkspaceEntry(item, rawPrefsById.get(wsId))
        if (!entry) continue
        if (isRemoteWorkspace(item)) {
          remoteWorkspaces.push(entry)
        } else {
          localWorkspaces.push(entry)
        }
      }
    }
  }

  settings.workspaces = remoteWorkspaces
  if (workspaceOrder.length > 0) state.workspaceOrder = workspaceOrder
  if (localWorkspaces.length > 0) state.localWorkspaces = localWorkspaces
  if (Object.keys(workspaceStates).length > 0) {
    state.workspaceStates = workspaceStates
  }
  if (Object.keys(extraKeys).length > 0) {
    state.extraKeys = extraKeys
  }

  const credentials: CredentialsEnvelope = {
    keys: credentialsKeys,
    ...(Object.keys(workspaceSecrets).length > 0 ? { workspaceSecrets } : {}),
  }

  return { settings, state, credentials }
}

function parseWorkspaceSecrets(
  rawWsSecrets: unknown,
): Record<string, WorkspaceCredentialSecrets> {
  const result: Record<string, WorkspaceCredentialSecrets> = {}
  if (!isPlainObject(rawWsSecrets)) return result
  for (const [wsId, value] of Object.entries(rawWsSecrets)) {
    if (typeof value === 'string' && value) {
      // 旧形式（s3SecretAccessKey のみ文字列で保存されていた場合）
      result[wsId] = { s3SecretAccessKey: value }
    } else if (isPlainObject(value)) {
      const accessKeyId =
        typeof value.s3AccessKeyId === 'string' && value.s3AccessKeyId
          ? value.s3AccessKeyId
          : undefined
      const secretAccessKey =
        typeof value.s3SecretAccessKey === 'string' && value.s3SecretAccessKey
          ? value.s3SecretAccessKey
          : undefined
      if (accessKeyId || secretAccessKey) {
        result[wsId] = {
          ...(accessKeyId ? { s3AccessKeyId: accessKeyId } : {}),
          ...(secretAccessKey ? { s3SecretAccessKey: secretAccessKey } : {}),
        }
      }
    }
  }
  return result
}

function hydrateStructuredWorkspaceToRuntime(
  entry: StructuredWorkspaceEntry,
  localState: WorkspaceLocalState | undefined,
  secrets: WorkspaceCredentialSecrets | undefined,
): Record<string, unknown> {
  const ws: Record<string, unknown> = {
    id: entry.id,
    name: entry.name,
    syncFilePath: buildDefaultSyncFilePath(entry.id),
    updatedAt: localState?.updatedAt ?? new Date(0).toISOString(),
  }
  if (entry.icon !== undefined) ws.icon = entry.icon
  if (entry.accent !== undefined) ws.accent = entry.accent
  if (entry.showNoteDate !== undefined) ws.showNoteDate = entry.showNoteDate
  if (entry.noteDateFormat !== undefined) {
    ws.noteDateFormat = entry.noteDateFormat
  }
  if (entry.focusNoteDateFormat !== undefined) {
    ws.focusNoteDateFormat = entry.focusNoteDateFormat
  }
  if (entry.readOnlySortBy !== undefined) {
    ws.readOnlySortBy = entry.readOnlySortBy
  }
  if (localState?.remoteMetaSynced !== undefined) {
    ws.remoteMetaSynced = localState.remoteMetaSynced
  }
  if (isPlainObject(entry.byosConfig)) {
    ws.byosConfig = {
      ...entry.byosConfig,
      ...(secrets?.s3AccessKeyId
        ? { s3AccessKeyId: secrets.s3AccessKeyId }
        : {}),
      ...(secrets?.s3SecretAccessKey
        ? { s3SecretAccessKey: secrets.s3SecretAccessKey }
        : {}),
    }
  }
  return ws
}

function hydrateLegacyFlatState(
  settingsObj: Record<string, unknown>,
  credentialsObj: Record<string, unknown>,
): Map<string, string> {
  const merged = new Map<string, string>()
  for (const [k, v] of Object.entries(settingsObj)) {
    if (typeof v === 'string') {
      merged.set(k, v)
    }
  }

  if (isPlainObject(credentialsObj.keys)) {
    for (const [k, v] of Object.entries(credentialsObj.keys)) {
      if (typeof v === 'string') {
        merged.set(k, v)
      }
    }
  }

  const wsSecrets = parseWorkspaceSecrets(credentialsObj.workspaceSecrets)
  const wsRaw = merged.get(WORKSPACES_KEY)
  if (wsRaw && Object.keys(wsSecrets).length > 0) {
    const parsed = tryParseJson(wsRaw)
    if (parsed.ok && Array.isArray(parsed.value)) {
      const rehydrated = parsed.value.map((item) => {
        if (!isPlainObject(item) || typeof item.id !== 'string') return item
        const secret = wsSecrets[item.id]
        if (!secret || !isPlainObject(item.byosConfig)) return item
        return {
          ...item,
          byosConfig: {
            ...item.byosConfig,
            ...(secret.s3AccessKeyId && !item.byosConfig.s3AccessKeyId
              ? { s3AccessKeyId: secret.s3AccessKeyId }
              : {}),
            ...(secret.s3SecretAccessKey && !item.byosConfig.s3SecretAccessKey
              ? { s3SecretAccessKey: secret.s3SecretAccessKey }
              : {}),
          },
        }
      })
      merged.set(WORKSPACES_KEY, JSON.stringify(rehydrated))
    }
  }

  return merged
}

function hydrateStructuredState(
  settingsObj: Record<string, unknown>,
  stateObj: Record<string, unknown>,
  credentialsObj: Record<string, unknown>,
): { map: Map<string, string>; baseline: StructuredSettingsFile } {
  const merged = new Map<string, string>()

  if (typeof settingsObj.theme === 'string') {
    merged.set(THEME_KEY, settingsObj.theme)
  }
  if (typeof settingsObj.locale === 'string') {
    merged.set(LOCALE_KEY, settingsObj.locale)
  }
  if (typeof stateObj.activeWorkspaceId === 'string') {
    merged.set(ACTIVE_WORKSPACE_KEY, stateObj.activeWorkspaceId)
  }

  if (isPlainObject(stateObj.extraKeys)) {
    for (const [k, v] of Object.entries(stateObj.extraKeys)) {
      if (typeof v === 'string') {
        merged.set(k, v)
      }
    }
  }

  if (isPlainObject(credentialsObj.keys)) {
    for (const [k, v] of Object.entries(credentialsObj.keys)) {
      if (typeof v === 'string') {
        merged.set(k, v)
      }
    }
  }

  const wsSecrets = parseWorkspaceSecrets(credentialsObj.workspaceSecrets)
  const wsStates = isPlainObject(stateObj.workspaceStates)
    ? (stateObj.workspaceStates as Record<string, WorkspaceLocalState>)
    : {}

  const entryById = new Map<string, StructuredWorkspaceEntry>()
  const remoteList = Array.isArray(settingsObj.workspaces)
    ? settingsObj.workspaces
    : []
  for (const item of remoteList) {
    const entry = normalizeWorkspaceEntry(item)
    if (!entry) continue
    entryById.set(entry.id, entry)
  }

  const localList = Array.isArray(stateObj.localWorkspaces)
    ? stateObj.localWorkspaces
    : []
  for (const item of localList) {
    const entry = normalizeWorkspaceEntry(item)
    if (!entry) continue
    if (!entryById.has(entry.id)) {
      entryById.set(entry.id, entry)
    }
  }

  const orderedIds: string[] = []
  const seen = new Set<string>()
  const rawOrder = Array.isArray(stateObj.workspaceOrder)
    ? stateObj.workspaceOrder
    : []
  for (const id of rawOrder) {
    if (typeof id === 'string' && entryById.has(id) && !seen.has(id)) {
      orderedIds.push(id)
      seen.add(id)
    }
  }
  for (const id of entryById.keys()) {
    if (!seen.has(id)) {
      orderedIds.push(id)
      seen.add(id)
    }
  }

  const runtimeWorkspaces: Record<string, unknown>[] = []
  for (const id of orderedIds) {
    const entry = entryById.get(id)!
    const localState = wsStates[id]
    runtimeWorkspaces.push(
      hydrateStructuredWorkspaceToRuntime(entry, localState, wsSecrets[id]),
    )

    const prefsObj: Record<string, unknown> = {}
    if (isPlainObject(entry.preferences)) {
      for (const field of SHARED_PREF_FIELDS) {
        if (entry.preferences[field] !== undefined) {
          prefsObj[field] = entry.preferences[field]
        }
      }
    }
    if (localState) {
      for (const field of LOCAL_PREF_FIELDS) {
        if (localState[field] !== undefined) {
          prefsObj[field] = localState[field]
        }
      }
    }
    if (Object.keys(prefsObj).length > 0) {
      merged.set(workspacePrefsKey(id), JSON.stringify(prefsObj))
    }
  }

  if (runtimeWorkspaces.length > 0) {
    merged.set(WORKSPACES_KEY, JSON.stringify(runtimeWorkspaces))
  }

  const baseline: StructuredSettingsFile = normalizeSettingsObject(settingsObj)
  return { map: merged, baseline }
}

function getWorkspaceDefChangedFields(
  a: StructuredWorkspaceEntry,
  b: StructuredWorkspaceEntry,
): string[] {
  const changed: string[] = []
  for (const field of WORKSPACE_DEF_FIELDS) {
    if (!deepEqual(a[field], b[field])) {
      changed.push(field)
    }
  }
  return changed
}

function indexWorkspacesById(
  list: unknown,
): Map<string, StructuredWorkspaceEntry> {
  const map = new Map<string, StructuredWorkspaceEntry>()
  if (!Array.isArray(list)) return map
  for (const item of list) {
    const entry = normalizeWorkspaceEntry(item)
    if (entry) {
      map.set(entry.id, entry)
    }
  }
  return map
}

function applyDiskWorkspaceToMemory(
  wsId: string,
  diskEntry: StructuredWorkspaceEntry,
  applyDef: boolean,
  applyPrefs: boolean,
): void {
  if (applyDef) {
    const wsRaw = memoryMap.get(WORKSPACES_KEY)
    const parsed = wsRaw ? tryParseJson(wsRaw) : { ok: true, value: [] }
    const list =
      parsed.ok && Array.isArray(parsed.value)
        ? ([...parsed.value] as Record<string, unknown>[])
        : []
    const existingIndex = list.findIndex(
      (item) => isPlainObject(item) && item.id === wsId,
    )
    const existing = existingIndex >= 0 ? list[existingIndex] : undefined
    const existingSecrets: WorkspaceCredentialSecrets | undefined =
      existing && isPlainObject(existing.byosConfig)
        ? {
            s3AccessKeyId:
              typeof existing.byosConfig.s3AccessKeyId === 'string'
                ? existing.byosConfig.s3AccessKeyId
                : undefined,
            s3SecretAccessKey:
              typeof existing.byosConfig.s3SecretAccessKey === 'string'
                ? existing.byosConfig.s3SecretAccessKey
                : undefined,
          }
        : undefined
    const localState: WorkspaceLocalState | undefined = existing
      ? {
          remoteMetaSynced:
            typeof existing.remoteMetaSynced === 'boolean'
              ? existing.remoteMetaSynced
              : undefined,
          updatedAt:
            typeof existing.updatedAt === 'string'
              ? existing.updatedAt
              : undefined,
        }
      : undefined
    const nextRuntime = hydrateStructuredWorkspaceToRuntime(
      diskEntry,
      localState,
      existingSecrets,
    )
    if (existingIndex >= 0) {
      list[existingIndex] = nextRuntime
    } else {
      list.push(nextRuntime)
    }
    memoryMap.set(WORKSPACES_KEY, JSON.stringify(list))
  }

  if (applyPrefs) {
    const key = workspacePrefsKey(wsId)
    const currentPrefs = safeParseJsonObject(memoryMap.get(key) ?? '{}')
    const nextPrefs = isPlainObject(diskEntry.preferences)
      ? diskEntry.preferences
      : undefined
    for (const field of SHARED_PREF_FIELDS) {
      if (nextPrefs && nextPrefs[field] !== undefined) {
        currentPrefs[field] = nextPrefs[field]
      } else {
        delete currentPrefs[field]
      }
    }
    if (Object.keys(currentPrefs).length > 0) {
      memoryMap.set(key, JSON.stringify(currentPrefs))
    } else {
      memoryMap.delete(key)
    }
  }
}

async function applyInitialSettingsAfterBootCorruption(
  diskRaw: string,
  diskObj: Record<string, unknown>,
): Promise<void> {
  const normalizedDisk = normalizeSettingsObject(diskObj)
  const externalEvent: ExternalSettingsAppliedEvent = {
    workspacesChanged: false,
    changedPrefsWorkspaceIds: [],
  }

  for (const key of ['theme', 'locale'] as const) {
    const storeKey = key === 'theme' ? THEME_KEY : LOCALE_KEY
    const prevVal = memoryMap.get(storeKey)
    const nextVal = normalizedDisk[key]
    if (!deepEqual(prevVal, nextVal)) {
      if (nextVal !== undefined) {
        memoryMap.set(storeKey, nextVal)
        mirrorThemeKeyToLocalStorage(storeKey, nextVal)
      } else {
        memoryMap.delete(storeKey)
        mirrorThemeKeyToLocalStorage(storeKey, null)
      }
      externalEvent[key] = nextVal
    }
  }

  const diskWorkspaces = normalizedDisk.workspaces ?? []
  const diskIds = new Set(diskWorkspaces.map((ws) => ws.id))
  const wsRaw = memoryMap.get(WORKSPACES_KEY)
  const parsedWs = wsRaw ? tryParseJson(wsRaw) : { ok: true, value: [] }
  const currentList =
    parsedWs.ok && Array.isArray(parsedWs.value)
      ? (parsedWs.value as Record<string, unknown>[])
      : []

  const filteredList = currentList.filter((item) => {
    if (!isPlainObject(item) || typeof item.id !== 'string') return false
    if (!isRemoteWorkspace(item)) return true
    return diskIds.has(item.id)
  })
  if (filteredList.length !== currentList.length) {
    memoryMap.set(WORKSPACES_KEY, JSON.stringify(filteredList))
    externalEvent.workspacesChanged = true
  }

  for (const entry of diskWorkspaces) {
    const prevPrefs = extractSharedPreferences(
      safeParseJsonObject(memoryMap.get(workspacePrefsKey(entry.id)) ?? '{}'),
    )
    const nextPrefs = extractSharedPreferences(entry.preferences)
    if (!deepEqual(prevPrefs, nextPrefs)) {
      externalEvent.changedPrefsWorkspaceIds.push(entry.id)
    }
    applyDiskWorkspaceToMemory(entry.id, entry, true, true)
    externalEvent.workspacesChanged = true
  }

  const formatted = formatSettingsJson(normalizedDisk)
  if (formatted !== diskRaw) {
    await backend.saveSettings(formatted)
  }
  baselineSettings = deepClone(normalizedDisk)

  if (
    'theme' in externalEvent ||
    'locale' in externalEvent ||
    externalEvent.workspacesChanged ||
    externalEvent.changedPrefsWorkspaceIds.length > 0
  ) {
    emitExternalApplied(externalEvent)
  }
}

async function mergeAndPersistSettings(options?: {
  mode?: 'save' | 'reload'
}): Promise<void> {
  const mode = options?.mode ?? 'save'
  if (mode === 'save' && settingsCorrupted) return

  const diskRaw = await backend.readSettings()
  const diskParsed = tryParseJson(diskRaw)
  if (!diskParsed.ok || !isPlainObject(diskParsed.value)) {
    setSettingsCorrupted(true)
    return
  }

  const diskObj = diskParsed.value
  const wasCorrupted = settingsCorrupted
  if (wasCorrupted) {
    setSettingsCorrupted(false)
    if (baselineSettings === null) {
      await applyInitialSettingsAfterBootCorruption(diskRaw, diskObj)
      return
    }
  }

  const { settings: appSettings } = splitForPersistence(memoryMap)
  const diskIsEmpty = Object.keys(diskObj).length === 0
  if (diskIsEmpty || isLegacyFlatSettings(diskObj)) {
    const formatted = formatSettingsJson(appSettings)
    await backend.saveSettings(formatted)
    baselineSettings = deepClone(appSettings)
    return
  }

  const base = baselineSettings ?? { schemaVersion: 1 as const }
  const normalizedDisk = normalizeSettingsObject(diskObj)
  const merged: StructuredSettingsFile = { schemaVersion: 1 }
  const externalEvent: ExternalSettingsAppliedEvent = {
    workspacesChanged: false,
    changedPrefsWorkspaceIds: [],
  }
  const pendingTopLevel: Partial<
    Record<'theme' | 'locale', string | undefined>
  > = {}
  const pendingDiskApplies: Array<{
    wsId: string
    diskEntry: StructuredWorkspaceEntry
    applyDef: boolean
    applyPrefs: boolean
  }> = []

  // トップレベル設定 (theme / locale) の 3-way キー単位マージ
  for (const key of ['theme', 'locale'] as const) {
    const baseVal = base[key]
    const appVal = appSettings[key]
    const diskVal = normalizedDisk[key]
    const appChanged = !deepEqual(appVal, baseVal)
    const diskChanged = !deepEqual(diskVal, baseVal)

    let chosen: string | undefined
    if (appChanged) {
      chosen = appVal
    } else if (diskChanged) {
      chosen = diskVal
      pendingTopLevel[key] = chosen
      externalEvent[key] = chosen
    } else {
      chosen = appVal ?? diskVal
    }
    if (chosen !== undefined) {
      merged[key] = chosen
    }
  }

  // workspaces の ID 単位マージと外部変更検知
  const baseWsMap = indexWorkspacesById(base.workspaces)
  const appWsMap = indexWorkspacesById(appSettings.workspaces)
  const diskWsMap = indexWorkspacesById(normalizedDisk.workspaces)

  const resultWorkspaces: StructuredWorkspaceEntry[] = []
  const seenIds = new Set<string>()
  const appOrder = (appSettings.workspaces ?? []).map((ws) => ws.id)
  const diskOrder = (normalizedDisk.workspaces ?? []).map((ws) => ws.id)

  let cancelled = false

  for (const wsId of appOrder) {
    if (seenIds.has(wsId)) continue
    seenIds.add(wsId)
    const baseEntry = baseWsMap.get(wsId)
    const appEntry = appWsMap.get(wsId)!
    const diskEntry = diskWsMap.get(wsId)

    // アプリで新規作成、または外部で削除（案A: アプリ優先で復元）
    if (!diskEntry) {
      resultWorkspaces.push(appEntry)
      continue
    }

    // preferences の自動後勝ちマージ（警告ダイアログ対象外）
    const basePrefs = extractSharedPreferences(baseEntry?.preferences) ?? {}
    const appPrefs = extractSharedPreferences(appEntry.preferences) ?? {}
    const diskPrefs = extractSharedPreferences(diskEntry.preferences) ?? {}
    const mergedPrefs: SharedPreferences = {}
    let prefsChangedFromDisk = false

    for (const field of SHARED_PREF_FIELDS) {
      const appChanged = !deepEqual(appPrefs[field], basePrefs[field])
      const diskChanged = !deepEqual(diskPrefs[field], basePrefs[field])
      let chosen: boolean | string | undefined
      if (appChanged) {
        chosen = appPrefs[field]
      } else if (diskChanged) {
        chosen = diskPrefs[field]
        prefsChangedFromDisk = true
      } else {
        chosen = appPrefs[field] ?? diskPrefs[field]
      }
      if (field === 'bundleChains' && typeof chosen === 'boolean') {
        mergedPrefs.bundleChains = chosen
      } else if (field === 'layoutMode' && typeof chosen === 'string') {
        mergedPrefs.layoutMode = chosen
      }
    }

    if (prefsChangedFromDisk) {
      pendingDiskApplies.push({
        wsId,
        diskEntry: { ...diskEntry, preferences: mergedPrefs },
        applyDef: false,
        applyPrefs: true,
      })
      externalEvent.changedPrefsWorkspaceIds.push(wsId)
    }

    // 定義本体の比較（accent を含む）
    const defAppChanged = baseEntry
      ? getWorkspaceDefChangedFields(appEntry, baseEntry).length > 0
      : true
    const defDiskChanged = baseEntry
      ? getWorkspaceDefChangedFields(diskEntry, baseEntry).length > 0
      : false
    const appDiffersDisk =
      getWorkspaceDefChangedFields(appEntry, diskEntry).length > 0

    let chosenDef: StructuredWorkspaceEntry = appEntry
    if (appDiffersDisk && defDiskChanged && !cancelled) {
      if (conflictResolver) {
        const choice = await conflictResolver({
          workspaceId: wsId,
          workspaceName: appEntry.name,
          changedFields: getWorkspaceDefChangedFields(appEntry, diskEntry),
        })
        if (choice === 'cancel') {
          cancelled = true
          break
        }
        if (choice === 'use-file') {
          chosenDef = diskEntry
          pendingDiskApplies.push({
            wsId,
            diskEntry,
            applyDef: true,
            applyPrefs: false,
          })
          externalEvent.workspacesChanged = true
        }
      } else if (!defAppChanged) {
        chosenDef = diskEntry
        pendingDiskApplies.push({
          wsId,
          diskEntry,
          applyDef: true,
          applyPrefs: false,
        })
        externalEvent.workspacesChanged = true
      }
    }

    const combined: StructuredWorkspaceEntry = {
      ...chosenDef,
      ...(Object.keys(mergedPrefs).length > 0
        ? { preferences: mergedPrefs }
        : {}),
    }
    if (Object.keys(mergedPrefs).length === 0) {
      delete combined.preferences
    }
    resultWorkspaces.push(combined)
  }

  if (cancelled) {
    return
  }

  // 外部で新規追加された ID（ベースラインになくディスクのみ存在）
  for (const wsId of diskOrder) {
    if (seenIds.has(wsId)) continue
    const baseEntry = baseWsMap.get(wsId)
    if (baseEntry) {
      // ベースラインにありアプリから欠落している → アプリ側の削除・ローカル化・ID変更を優先して除去
      continue
    }
    const diskEntry = diskWsMap.get(wsId)!
    resultWorkspaces.push(diskEntry)
    pendingDiskApplies.push({
      wsId,
      diskEntry,
      applyDef: true,
      applyPrefs: true,
    })
    externalEvent.workspacesChanged = true
  }

  merged.workspaces = resultWorkspaces

  // 全件確認完了後にメモリへ一括適用する
  for (const key of ['theme', 'locale'] as const) {
    if (!(key in pendingTopLevel)) continue
    const chosen = pendingTopLevel[key]
    const storeKey = key === 'theme' ? THEME_KEY : LOCALE_KEY
    if (chosen !== undefined) {
      memoryMap.set(storeKey, chosen)
      mirrorThemeKeyToLocalStorage(storeKey, chosen)
    } else {
      memoryMap.delete(storeKey)
      mirrorThemeKeyToLocalStorage(storeKey, null)
    }
  }
  for (const pending of pendingDiskApplies) {
    applyDiskWorkspaceToMemory(
      pending.wsId,
      pending.diskEntry,
      pending.applyDef,
      pending.applyPrefs,
    )
  }

  const formattedMerged = formatSettingsJson(merged)
  const appHasChanges = !deepEqual(appSettings, base)
  if (formattedMerged !== diskRaw || appHasChanges) {
    await backend.saveSettings(formattedMerged)
  }
  baselineSettings = deepClone(merged)

  if (
    'theme' in externalEvent ||
    'locale' in externalEvent ||
    externalEvent.workspacesChanged ||
    externalEvent.changedPrefsWorkspaceIds.length > 0
  ) {
    emitExternalApplied(externalEvent)
  }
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
      .then(() => mergeAndPersistSettings())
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
    .then(() => mergeAndPersistSettings({ mode: 'reload' }))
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
