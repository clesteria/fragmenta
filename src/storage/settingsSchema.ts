export const WORKSPACES_KEY = 'fragmenta_workspaces_v1'
export const ACTIVE_WORKSPACE_KEY = 'fragmenta_active_workspace_v1'
export const THEME_KEY = 'fragmenta_theme_v1'
export const LOCALE_KEY = 'fragmenta_locale_v1'
export const WORKSPACE_PREFS_PREFIX = 'fragmenta_workspace_prefs_'
export const WORKSPACE_PREFS_SUFFIX = '_v1'

export const CREDENTIAL_KEYS = new Set<string>([
  'fragmenta_byos_s3_credentials_v1',
  'fragmenta_byos_oauth_tokens_v1',
  'fragmenta_byos_oauth_token_v1',
])

export const WORKSPACE_DEF_FIELDS = [
  'name',
  'icon',
  'accent',
  'showNoteDate',
  'noteDateFormat',
  'focusNoteDateFormat',
  'readOnlySortBy',
  'byosConfig',
] as const

export const SHARED_PREF_FIELDS = ['bundleChains', 'layoutMode'] as const
export const LOCAL_PREF_FIELDS = ['sortBy', 'autoSync'] as const

export const GITLAB_PUBLIC_CONFIG_FIELDS = [
  'mode',
  'provider',
  'gitlabUrl',
  'projectId',
  'branch',
  'clientId',
] as const

export const S3_PUBLIC_CONFIG_FIELDS = [
  'mode',
  'provider',
  's3Endpoint',
  's3Region',
  's3Bucket',
  's3ForcePathStyle',
  's3PublicUrl',
] as const

export interface WorkspaceCredentialSecrets {
  s3AccessKeyId?: string
  s3SecretAccessKey?: string
}

export interface CredentialsEnvelope {
  keys?: Record<string, string>
  workspaceSecrets?: Record<string, WorkspaceCredentialSecrets>
}

export interface SharedPreferences {
  bundleChains?: boolean
  layoutMode?: string
}

export interface StructuredWorkspaceEntry {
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

export interface StructuredSettingsFile {
  schemaVersion: 1
  theme?: string
  locale?: string
  workspaces?: StructuredWorkspaceEntry[]
}

export interface WorkspaceLocalState {
  sortBy?: string
  autoSync?: boolean
  remoteMetaSynced?: boolean
  updatedAt?: string
}

export interface StructuredStateFile {
  schemaVersion: 1
  activeWorkspaceId?: string
  workspaceOrder?: string[]
  localWorkspaces?: StructuredWorkspaceEntry[]
  workspaceStates?: Record<string, WorkspaceLocalState>
  extraKeys?: Record<string, string>
}

export function isPlainObject(
  value: unknown,
): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function tryParseJson(
  raw: string,
): { ok: true; value: unknown } | { ok: false } {
  try {
    return { ok: true, value: JSON.parse(raw) }
  } catch {
    return { ok: false }
  }
}

export function safeParseJsonObject(raw: string): Record<string, unknown> {
  const res = tryParseJson(raw)
  return res.ok && isPlainObject(res.value) ? res.value : {}
}

export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function stableStringify(value: unknown): string {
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

export function deepEqual(a: unknown, b: unknown): boolean {
  return stableStringify(a) === stableStringify(b)
}

export function formatSettingsJson(obj: StructuredSettingsFile): string {
  const ordered: Record<string, unknown> = { schemaVersion: 1 }
  if (typeof obj.theme === 'string') ordered.theme = obj.theme
  if (typeof obj.locale === 'string') ordered.locale = obj.locale
  if (Array.isArray(obj.workspaces)) {
    ordered.workspaces = obj.workspaces.map(orderWorkspaceEntry)
  }
  return `${JSON.stringify(ordered, null, 2)}\n`
}

export function formatStateJson(obj: StructuredStateFile): string {
  return `${JSON.stringify(obj, null, 2)}\n`
}

export function workspacePrefsKey(workspaceId: string): string {
  return `${WORKSPACE_PREFS_PREFIX}${workspaceId}${WORKSPACE_PREFS_SUFFIX}`
}

export function parseWorkspacePrefsKey(key: string): string | null {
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

export function buildDefaultSyncFilePath(workspaceId: string): string {
  return `${workspaceId}/notes.json`
}

export function sanitizePublicByosConfig(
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

export function extractSharedPreferences(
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

export function orderWorkspaceEntry(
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

export function buildWorkspaceEntry(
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

export function isRemoteWorkspace(rawWs: Record<string, unknown>): boolean {
  return isPlainObject(rawWs.byosConfig) && rawWs.byosConfig.mode === 'remote'
}

export function normalizeWorkspaceEntry(
  raw: unknown,
): StructuredWorkspaceEntry | null {
  if (!isPlainObject(raw)) return null
  return buildWorkspaceEntry(raw, raw.preferences)
}

export function normalizeSettingsObject(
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

export function isLegacyFlatSettings(obj: Record<string, unknown>): boolean {
  if (obj.schemaVersion === 1) return false
  return Object.keys(obj).some((k) => k.startsWith('fragmenta_'))
}

export function splitForPersistence(map: Map<string, string>): {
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

export function parseWorkspaceSecrets(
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

export function hydrateStructuredWorkspaceToRuntime(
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

export function hydrateLegacyFlatState(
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

export function hydrateStructuredState(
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
