import {
  deepClone,
  deepEqual,
  extractSharedPreferences,
  formatSettingsJson,
  hydrateStructuredWorkspaceToRuntime,
  isLegacyFlatSettings,
  isPlainObject,
  isRemoteWorkspace,
  LOCALE_KEY,
  normalizeSettingsObject,
  normalizeWorkspaceEntry,
  safeParseJsonObject,
  SHARED_PREF_FIELDS,
  splitForPersistence,
  THEME_KEY,
  tryParseJson,
  WORKSPACE_DEF_FIELDS,
  WORKSPACES_KEY,
  workspacePrefsKey,
  type SharedPreferences,
  type StructuredSettingsFile,
  type StructuredWorkspaceEntry,
  type WorkspaceCredentialSecrets,
  type WorkspaceLocalState,
} from './settingsSchema'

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

export interface SettingsMergeContext {
  memoryMap: Map<string, string>
  baselineSettings: StructuredSettingsFile | null
  setBaselineSettings: (next: StructuredSettingsFile | null) => void
  settingsCorrupted: boolean
  setSettingsCorrupted: (next: boolean) => void
  conflictResolver:
    | ((conflict: SettingsWorkspaceConflict) => Promise<SettingsConflictChoice>)
    | null
  readSettings: () => Promise<string>
  saveSettings: (content: string) => Promise<void>
  mirrorThemeKeyToLocalStorage: (key: string, value: string | null) => void
  emitExternalApplied: (event: ExternalSettingsAppliedEvent) => void
}

export function getWorkspaceDefChangedFields(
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

export function indexWorkspacesById(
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

export function applyDiskWorkspaceToMemory(
  memoryMap: Map<string, string>,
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

export async function applyInitialSettingsAfterBootCorruption(
  ctx: SettingsMergeContext,
  diskRaw: string,
  diskObj: Record<string, unknown>,
): Promise<void> {
  const { memoryMap } = ctx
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
        ctx.mirrorThemeKeyToLocalStorage(storeKey, nextVal)
      } else {
        memoryMap.delete(storeKey)
        ctx.mirrorThemeKeyToLocalStorage(storeKey, null)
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
    applyDiskWorkspaceToMemory(memoryMap, entry.id, entry, true, true)
    externalEvent.workspacesChanged = true
  }

  const formatted = formatSettingsJson(normalizedDisk)
  if (formatted !== diskRaw) {
    await ctx.saveSettings(formatted)
  }
  ctx.setBaselineSettings(deepClone(normalizedDisk))

  if (
    'theme' in externalEvent ||
    'locale' in externalEvent ||
    externalEvent.workspacesChanged ||
    externalEvent.changedPrefsWorkspaceIds.length > 0
  ) {
    ctx.emitExternalApplied(externalEvent)
  }
}

export async function mergeAndPersistSettings(
  ctx: SettingsMergeContext,
  options?: {
    mode?: 'save' | 'reload'
  },
): Promise<void> {
  const mode = options?.mode ?? 'save'
  if (mode === 'save' && ctx.settingsCorrupted) return

  const diskRaw = await ctx.readSettings()
  const diskParsed = tryParseJson(diskRaw)
  if (!diskParsed.ok || !isPlainObject(diskParsed.value)) {
    ctx.setSettingsCorrupted(true)
    return
  }

  const diskObj = diskParsed.value
  const wasCorrupted = ctx.settingsCorrupted
  if (wasCorrupted) {
    ctx.setSettingsCorrupted(false)
    if (ctx.baselineSettings === null) {
      await applyInitialSettingsAfterBootCorruption(ctx, diskRaw, diskObj)
      return
    }
  }

  const { memoryMap } = ctx
  const { settings: appSettings } = splitForPersistence(memoryMap)
  const diskIsEmpty = Object.keys(diskObj).length === 0
  if (diskIsEmpty || isLegacyFlatSettings(diskObj)) {
    const formatted = formatSettingsJson(appSettings)
    await ctx.saveSettings(formatted)
    ctx.setBaselineSettings(deepClone(appSettings))
    return
  }

  const base = ctx.baselineSettings ?? { schemaVersion: 1 as const }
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
      if (ctx.conflictResolver) {
        const choice = await ctx.conflictResolver({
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
      ctx.mirrorThemeKeyToLocalStorage(storeKey, chosen)
    } else {
      memoryMap.delete(storeKey)
      ctx.mirrorThemeKeyToLocalStorage(storeKey, null)
    }
  }
  for (const pending of pendingDiskApplies) {
    applyDiskWorkspaceToMemory(
      memoryMap,
      pending.wsId,
      pending.diskEntry,
      pending.applyDef,
      pending.applyPrefs,
    )
  }

  const formattedMerged = formatSettingsJson(merged)
  const appHasChanges = !deepEqual(appSettings, base)
  if (formattedMerged !== diskRaw || appHasChanges) {
    await ctx.saveSettings(formattedMerged)
  }
  ctx.setBaselineSettings(deepClone(merged))

  if (
    'theme' in externalEvent ||
    'locale' in externalEvent ||
    externalEvent.workspacesChanged ||
    externalEvent.changedPrefsWorkspaceIds.length > 0
  ) {
    ctx.emitExternalApplied(externalEvent)
  }
}
