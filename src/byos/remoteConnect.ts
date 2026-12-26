import {
  buildWorkspaceFilePath,
  createLocalizedError,
  parseExportedNotesJson,
  parseWorkspaceDataJson,
} from '../domain'
import type { NoteSortBy, WorkspaceDataFile, WorkspaceIconKey } from '../types'
import type { ByosConfig } from './config'
import { createRemoteStorageProvider } from './providerFactory'

const PENDING_REMOTE_CONNECT_KEY = 'fragmenta_pending_remote_connect_v1'

export interface PendingRemoteConnectDraft {
  targetId: string
  name: string
  icon?: WorkspaceIconKey
  showNoteDate?: boolean
  noteDateFormat?: string
  focusNoteDateFormat?: string
  readOnlySortBy?: NoteSortBy
  byosConfig: ByosConfig
}

export type RemoteWorkspaceCheckResult =
  | {
      exists: false
      revision: string | null
    }
  | {
      exists: true
      revision: string | null
      data: WorkspaceDataFile
    }

/**
 * OAuth PKCE リダイレクト前に ID 指定接続用の仮接続入力を sessionStorage へ保存する。
 */
export function savePendingRemoteConnectDraft(
  draft: PendingRemoteConnectDraft,
): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(PENDING_REMOTE_CONNECT_KEY, JSON.stringify(draft))
  } catch {
    throw createLocalizedError({
      en: 'Failed to save temporary connection settings to browser storage. Check storage limits or privacy settings.',
      ja: 'ブラウザストレージへの仮接続設定の保存に失敗しました。容量上限やプライバシー設定を確認してください。',
    })
  }
}

/**
 * sessionStorage に保存された ID 指定接続用の仮接続入力を取得する。
 */
export function getPendingRemoteConnectDraft(): PendingRemoteConnectDraft | null {
  if (typeof sessionStorage === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(PENDING_REMOTE_CONNECT_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<PendingRemoteConnectDraft>
    if (
      !parsed ||
      typeof parsed.targetId !== 'string' ||
      typeof parsed.name !== 'string' ||
      !parsed.byosConfig ||
      typeof parsed.byosConfig !== 'object'
    ) {
      return null
    }
    return parsed as PendingRemoteConnectDraft
  } catch {
    return null
  }
}

/**
 * sessionStorage の ID 指定接続用仮接続入力を削除する。
 */
export function clearPendingRemoteConnectDraft(): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.removeItem(PENDING_REMOTE_CONNECT_KEY)
  } catch {
    // 削除系は no-op とする
  }
}

/**
 * 指定された Workspace ID に対応するリモートデータ（`<id>/notes.json`）の存在確認とスキーマ検証を行う。
 */
export async function checkRemoteWorkspaceById(
  config: ByosConfig,
  targetId: string,
  token?: string | null,
): Promise<RemoteWorkspaceCheckResult> {
  const provider = createRemoteStorageProvider(config)
  const filePath = buildWorkspaceFilePath(targetId)
  const raw = await provider.pullRawFile({
    filePath,
    token: token ?? undefined,
  })
  if (!raw.exists) {
    return {
      exists: false,
      revision: raw.revision ?? null,
    }
  }

  const parsed = JSON.parse(raw.content) as unknown
  if (Array.isArray(parsed)) {
    const notes = parseExportedNotesJson(raw.content)
    return {
      exists: true,
      revision: raw.revision ?? null,
      data: {
        version: 3,
        notes,
        decks: [],
      },
    }
  }

  const wsData = parseWorkspaceDataJson(raw.content)
  return {
    exists: true,
    revision: raw.revision ?? null,
    data: wsData,
  }
}
