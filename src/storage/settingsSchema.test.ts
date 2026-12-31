import { describe, expect, it } from 'vitest'
import {
  buildWorkspaceEntry,
  deepClone,
  deepEqual,
  extractSharedPreferences,
  formatSettingsJson,
  hydrateLegacyFlatState,
  hydrateStructuredState,
  hydrateStructuredWorkspaceToRuntime,
  isLegacyFlatSettings,
  parseWorkspacePrefsKey,
  parseWorkspaceSecrets,
  sanitizePublicByosConfig,
  splitForPersistence,
  stableStringify,
  WORKSPACE_PREFS_PREFIX,
  WORKSPACE_PREFS_SUFFIX,
  WORKSPACES_KEY,
} from './settingsSchema'

describe('settingsSchema', () => {
  it('parseWorkspacePrefsKey は空 ID や形式不一致を null として扱う', () => {
    expect(parseWorkspacePrefsKey('fragmenta_workspace_prefs_ws1_v1')).toBe(
      'ws1',
    )
    expect(
      parseWorkspacePrefsKey(
        `${WORKSPACE_PREFS_PREFIX}${WORKSPACE_PREFS_SUFFIX}`,
      ),
    ).toBeNull()
    expect(parseWorkspacePrefsKey('other_key')).toBeNull()
  })

  it('deepEqual / stableStringify はキー順を無視し、deepClone は値コピーを返す', () => {
    expect(stableStringify({ b: 2, a: 1 })).toBe('{"a":1,"b":2}')
    expect(deepEqual({ a: 1, b: [2, 3] }, { b: [2, 3], a: 1 })).toBe(true)
    const src = { nested: { flag: true } }
    const cloned = deepClone(src)
    expect(cloned).toEqual(src)
    expect(cloned).not.toBe(src)
  })

  it('sanitizePublicByosConfig は非 remote を除外し、s3/gitlab の公開項目のみ残す', () => {
    expect(sanitizePublicByosConfig(null)).toBeUndefined()
    expect(sanitizePublicByosConfig({ mode: 'local' })).toBeUndefined()
    expect(
      sanitizePublicByosConfig({
        mode: 'remote',
        provider: 's3',
        s3Endpoint: 'https://s3.example.com',
        s3Region: '',
        s3Bucket: 'my-bucket',
        s3ForcePathStyle: false,
        s3SecretAccessKey: 'secret',
      }),
    ).toEqual({
      mode: 'remote',
      provider: 's3',
      s3Endpoint: 'https://s3.example.com',
      s3Bucket: 'my-bucket',
      s3ForcePathStyle: false,
    })
    expect(
      sanitizePublicByosConfig({
        mode: 'remote',
        provider: 'gitlab',
        gitlabUrl: 'https://gitlab.example.com',
        projectId: '123',
        branch: 'main',
        clientId: 'cid',
        accessToken: 'token',
      }),
    ).toEqual({
      mode: 'remote',
      provider: 'gitlab',
      gitlabUrl: 'https://gitlab.example.com',
      projectId: '123',
      branch: 'main',
      clientId: 'cid',
    })
  })

  it('buildWorkspaceEntry は任意フィールドを保持し、空の id/name は null を返す', () => {
    expect(buildWorkspaceEntry({ id: ' ', name: 'WS' }, undefined)).toBeNull()
    expect(buildWorkspaceEntry({ id: 'ws1', name: '' }, undefined)).toBeNull()

    const entry = buildWorkspaceEntry(
      {
        id: ' ws1 ',
        name: ' Main ',
        icon: 'folder',
        accent: 'emerald',
        showNoteDate: true,
        noteDateFormat: 'yyyy-MM-dd',
        focusNoteDateFormat: 'yyyy-MM-dd HH:mm',
        readOnlySortBy: 'title-asc',
      },
      { bundleChains: false, layoutMode: 'list', sortBy: 'updated-desc' },
    )
    expect(entry).toEqual({
      id: 'ws1',
      name: 'Main',
      icon: 'folder',
      accent: 'emerald',
      showNoteDate: true,
      noteDateFormat: 'yyyy-MM-dd',
      focusNoteDateFormat: 'yyyy-MM-dd HH:mm',
      readOnlySortBy: 'title-asc',
      preferences: { bundleChains: false, layoutMode: 'list' },
    })
    expect(extractSharedPreferences({})).toBeUndefined()
  })

  it('parseWorkspaceSecrets は旧文字列形式と新オブジェクト形式を変換し、不正値を無視する', () => {
    expect(parseWorkspaceSecrets(null)).toEqual({})
    expect(
      parseWorkspaceSecrets({
        ws_old: 'legacy-secret',
        ws_new: { s3AccessKeyId: 'ak', s3SecretAccessKey: 'sk' },
        ws_empty: { s3AccessKeyId: '' },
      }),
    ).toEqual({
      ws_old: { s3SecretAccessKey: 'legacy-secret' },
      ws_new: { s3AccessKeyId: 'ak', s3SecretAccessKey: 'sk' },
    })
  })

  it('hydrateStructuredWorkspaceToRuntime は任意日付・ソート設定と秘密情報を復元する', () => {
    const runtime = hydrateStructuredWorkspaceToRuntime(
      {
        id: 'ws1',
        name: 'WS 1',
        showNoteDate: false,
        noteDateFormat: 'MM/dd',
        focusNoteDateFormat: 'yyyy/MM/dd HH:mm',
        readOnlySortBy: 'created-asc',
        byosConfig: { mode: 'remote', provider: 's3', s3Bucket: 'b' },
      },
      { remoteMetaSynced: true, updatedAt: '2026-01-01T00:00:00.000Z' },
      { s3AccessKeyId: 'ak', s3SecretAccessKey: 'sk' },
    )
    expect(runtime).toEqual({
      id: 'ws1',
      name: 'WS 1',
      syncFilePath: 'ws1/notes.json',
      updatedAt: '2026-01-01T00:00:00.000Z',
      showNoteDate: false,
      noteDateFormat: 'MM/dd',
      focusNoteDateFormat: 'yyyy/MM/dd HH:mm',
      readOnlySortBy: 'created-asc',
      remoteMetaSynced: true,
      byosConfig: {
        mode: 'remote',
        provider: 's3',
        s3Bucket: 'b',
        s3AccessKeyId: 'ak',
        s3SecretAccessKey: 'sk',
      },
    })
  })

  it('splitForPersistence は非配列・不正エントリをスキップし、extraKeys を state に分離する', () => {
    const map = new Map<string, string>([
      [WORKSPACES_KEY, JSON.stringify(['invalid', { id: '  ' }])],
      ['fragmenta_custom_extra_v1', 'value'],
    ])
    const result = splitForPersistence(map)
    expect(result.settings.workspaces).toEqual([])
    expect(result.state.extraKeys).toEqual({
      fragmenta_custom_extra_v1: 'value',
    })
    expect(isLegacyFlatSettings({ schemaVersion: 1 })).toBe(false)
    expect(isLegacyFlatSettings({ fragmenta_theme_v1: 'dark' })).toBe(true)
    expect(
      formatSettingsJson({
        schemaVersion: 1,
        theme: 'dark',
        workspaces: [],
      }),
    ).toBe(
      '{\n  "schemaVersion": 1,\n  "theme": "dark",\n  "workspaces": []\n}\n',
    )
  })

  it('hydrateLegacyFlatState / hydrateStructuredState は extraKeys・credentials.keys・非オブジェクト要素を適切に扱う', () => {
    const legacyMap = hydrateLegacyFlatState(
      {
        fragmenta_theme_v1: 'dark',
        fragmenta_workspaces_v1: JSON.stringify([
          'invalid',
          { id: 'ws1', byosConfig: { mode: 'remote', provider: 's3' } },
          { id: 'ws2', byosConfig: { mode: 'local' } },
        ]),
        ignored_non_string: 123,
      },
      {
        keys: { fragmenta_byos_oauth_token_v1: 'tok', invalid: 1 },
        workspaceSecrets: {
          ws1: { s3AccessKeyId: 'ak', s3SecretAccessKey: 'sk' },
        },
      },
    )
    expect(legacyMap.get('fragmenta_byos_oauth_token_v1')).toBe('tok')
    const legacyWs = JSON.parse(legacyMap.get(WORKSPACES_KEY) ?? '[]')
    expect(legacyWs[1].byosConfig.s3AccessKeyId).toBe('ak')
    expect(legacyWs[1].byosConfig.s3SecretAccessKey).toBe('sk')

    const structured = hydrateStructuredState(
      {
        schemaVersion: 1,
        workspaces: [null, { id: 'ws1', name: 'One' }],
      },
      {
        schemaVersion: 1,
        localWorkspaces: [null, { id: 'ws2', name: 'Two' }],
        workspaceOrder: ['missing', 'ws1', 'ws1'],
        extraKeys: { custom_key: 'custom_val', bad: 42 },
      },
      {
        keys: { fragmenta_byos_oauth_tokens_v1: '{}', bad: 99 },
      },
    )
    expect(structured.map.get('custom_key')).toBe('custom_val')
    expect(structured.map.get('fragmenta_byos_oauth_tokens_v1')).toBe('{}')
    expect(
      JSON.parse(structured.map.get(WORKSPACES_KEY) ?? '[]').map(
        (w: { id: string }) => w.id,
      ),
    ).toEqual(['ws1', 'ws2'])
  })
})
