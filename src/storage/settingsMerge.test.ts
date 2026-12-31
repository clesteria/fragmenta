import { describe, expect, it, vi } from 'vitest'
import {
  applyDiskWorkspaceToMemory,
  getWorkspaceDefChangedFields,
  indexWorkspacesById,
  mergeAndPersistSettings,
  type ExternalSettingsAppliedEvent,
  type SettingsMergeContext,
} from './settingsMerge'
import {
  WORKSPACES_KEY,
  workspacePrefsKey,
  type StructuredSettingsFile,
} from './settingsSchema'

function createContext(
  memoryMap: Map<string, string>,
  initialDisk: string,
  initialBaseline: StructuredSettingsFile | null,
) {
  let disk = initialDisk
  let baseline = initialBaseline
  let corrupted = false
  const events: ExternalSettingsAppliedEvent[] = []
  const mirrorCalls: Array<[string, string | null]> = []
  const saveSettings = vi.fn(async (content: string) => {
    disk = content
  })

  const ctx: SettingsMergeContext = {
    memoryMap,
    get baselineSettings() {
      return baseline
    },
    setBaselineSettings: (next) => {
      baseline = next
    },
    get settingsCorrupted() {
      return corrupted
    },
    setSettingsCorrupted: (next) => {
      corrupted = next
    },
    conflictResolver: null,
    readSettings: async () => disk,
    saveSettings,
    mirrorThemeKeyToLocalStorage: (key, value) => {
      mirrorCalls.push([key, value])
    },
    emitExternalApplied: (event) => {
      events.push(event)
    },
  }

  return {
    ctx,
    getDisk: () => disk,
    getBaseline: () => baseline,
    events,
    mirrorCalls,
    saveSettings,
  }
}

describe('settingsMerge', () => {
  it('indexWorkspacesById と getWorkspaceDefChangedFields は不正要素を無視し差分フィールドを返す', () => {
    const map = indexWorkspacesById([null, { id: 'ws1', name: 'One' }])
    expect(map.size).toBe(1)
    expect(indexWorkspacesById('not-array').size).toBe(0)
    expect(
      getWorkspaceDefChangedFields(
        { id: 'ws1', name: 'One', accent: 'blue' },
        { id: 'ws1', name: 'Two', accent: 'blue' },
      ),
    ).toEqual(['name'])
  })

  it('mergeAndPersistSettings はアプリ側で変更した layoutMode を保持し、ディスク側の他項目とマージする', async () => {
    const ws = {
      id: 'ws1',
      name: 'Remote',
      syncFilePath: 'ws1/notes.json',
      updatedAt: '2026-01-01T00:00:00.000Z',
      byosConfig: { mode: 'remote', provider: 's3', s3Bucket: 'b' },
    }
    const memoryMap = new Map<string, string>([
      [WORKSPACES_KEY, JSON.stringify([ws])],
      [
        workspacePrefsKey('ws1'),
        JSON.stringify({ bundleChains: true, layoutMode: 'list' }),
      ],
    ])
    const baseline: StructuredSettingsFile = {
      schemaVersion: 1,
      workspaces: [
        {
          id: 'ws1',
          name: 'Remote',
          byosConfig: { mode: 'remote', provider: 's3', s3Bucket: 'b' },
          preferences: { bundleChains: true, layoutMode: 'grid' },
        },
      ],
    }
    const disk = JSON.stringify(
      {
        schemaVersion: 1,
        workspaces: [
          {
            id: 'ws1',
            name: 'Remote',
            byosConfig: { mode: 'remote', provider: 's3', s3Bucket: 'b' },
            preferences: { bundleChains: false, layoutMode: 'grid' },
          },
        ],
      },
      null,
      2,
    )
    const { ctx, getDisk, events } = createContext(memoryMap, disk, baseline)
    await mergeAndPersistSettings(ctx, { mode: 'save' })

    const saved = JSON.parse(getDisk()) as StructuredSettingsFile
    expect(saved.workspaces?.[0]?.preferences).toEqual({
      bundleChains: false,
      layoutMode: 'list',
    })
    expect(events).toEqual([
      {
        workspacesChanged: false,
        changedPrefsWorkspaceIds: ['ws1'],
      },
    ])
  })

  it('applyDiskWorkspaceToMemory は既存のワークスペース配列が無い場合にも追加できる', () => {
    const memoryMap = new Map<string, string>()
    applyDiskWorkspaceToMemory(
      memoryMap,
      'ws_new',
      { id: 'ws_new', name: 'New', preferences: { layoutMode: 'grid' } },
      true,
      true,
    )
    const list = JSON.parse(memoryMap.get(WORKSPACES_KEY) ?? '[]')
    expect(list).toHaveLength(1)
    expect(list[0].id).toBe('ws_new')
    expect(
      JSON.parse(memoryMap.get(workspacePrefsKey('ws_new')) ?? '{}'),
    ).toEqual({ layoutMode: 'grid' })
  })
})
