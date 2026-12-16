import { resolveRuntimeLocale, type Locale } from '../domain/i18n'
import type { WorkspaceMeta } from '../types'

const SAMPLE_WORKSPACES_JA: WorkspaceMeta[] = [
  {
    id: 'ws-guide',
    name: '使い方・基本操作',
    icon: 'guide',
    syncFilePath: 'ws-guide/notes.json',
    updatedAt: '2026-11-25T11:10:00.000Z',
  },
  {
    id: 'ws-settings',
    name: '設定詳細・連携',
    icon: 'settings',
    syncFilePath: 'ws-settings/notes.json',
    updatedAt: '2026-11-25T13:40:00.000Z',
  },
  {
    id: 'ws-log',
    name: '日常ログ（マイクロブログ例）',
    icon: 'default',
    syncFilePath: 'ws-log/notes.json',
    updatedAt: '2026-11-22T21:10:00.000Z',
    showNoteDate: true,
    noteDateFormat: '%Y/%m/%d(%a) %H:%M',
    readOnlySortBy: 'created_at_desc',
  },
]

const SAMPLE_WORKSPACES_EN: WorkspaceMeta[] = [
  {
    id: 'ws-guide',
    name: 'Getting Started',
    icon: 'guide',
    syncFilePath: 'ws-guide/notes.json',
    updatedAt: '2026-11-25T11:10:00.000Z',
  },
  {
    id: 'ws-settings',
    name: 'Settings & Sync',
    icon: 'settings',
    syncFilePath: 'ws-settings/notes.json',
    updatedAt: '2026-11-25T13:40:00.000Z',
  },
  {
    id: 'ws-log',
    name: 'Daily Log (Microblog)',
    icon: 'default',
    syncFilePath: 'ws-log/notes.json',
    updatedAt: '2026-11-22T21:10:00.000Z',
    showNoteDate: true,
    noteDateFormat: '%Y-%m-%d (%a) %H:%M',
    readOnlySortBy: 'created_at_desc',
  },
]

const SAMPLE_WORKSPACES_BY_LOCALE: Record<Locale, WorkspaceMeta[]> = {
  en: SAMPLE_WORKSPACES_EN,
  ja: SAMPLE_WORKSPACES_JA,
}

/**
 * 指定ロケールに対応する初期サンプルワークスペース定義一覧を返す。
 */
export function getSampleWorkspaces(
  locale: Locale = resolveRuntimeLocale(),
): WorkspaceMeta[] {
  return SAMPLE_WORKSPACES_BY_LOCALE[locale].map((w) => ({ ...w }))
}
