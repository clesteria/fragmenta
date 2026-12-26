import { resolveRuntimeLocale, type Locale } from '../domain/i18n'
import type { WorkspaceMeta } from '../types'

const DEMO_WORKSPACES_JA: WorkspaceMeta[] = [
  {
    id: 'wsguide',
    name: '使い方・基本操作',
    icon: 'guide',
    syncFilePath: 'wsguide/notes.json',
    updatedAt: '2026-11-25T11:10:00.000Z',
  },
  {
    id: 'wssettings',
    name: '設定詳細・連携',
    icon: 'settings',
    syncFilePath: 'wssettings/notes.json',
    updatedAt: '2026-11-25T13:40:00.000Z',
  },
  {
    id: 'wslog',
    name: '日常ログ（マイクロブログ例）',
    icon: 'default',
    syncFilePath: 'wslog/notes.json',
    updatedAt: '2026-11-22T21:10:00.000Z',
    showNoteDate: true,
    noteDateFormat: '%Y/%m/%d(%a) %H:%M',
    readOnlySortBy: 'created_at_desc',
  },
]

const DEMO_WORKSPACES_EN: WorkspaceMeta[] = [
  {
    id: 'wsguide',
    name: 'Getting Started',
    icon: 'guide',
    syncFilePath: 'wsguide/notes.json',
    updatedAt: '2026-11-25T11:10:00.000Z',
  },
  {
    id: 'wssettings',
    name: 'Settings & Sync',
    icon: 'settings',
    syncFilePath: 'wssettings/notes.json',
    updatedAt: '2026-11-25T13:40:00.000Z',
  },
  {
    id: 'wslog',
    name: 'Daily Log (Microblog)',
    icon: 'default',
    syncFilePath: 'wslog/notes.json',
    updatedAt: '2026-11-22T21:10:00.000Z',
    showNoteDate: true,
    noteDateFormat: '%Y-%m-%d (%a) %H:%M',
    readOnlySortBy: 'created_at_desc',
  },
]

const DEMO_WORKSPACES_BY_LOCALE: Record<Locale, WorkspaceMeta[]> = {
  en: DEMO_WORKSPACES_EN,
  ja: DEMO_WORKSPACES_JA,
}

/**
 * デモビルド専用のサンプルワークスペース定義一覧を返す。
 */
export function getDemoWorkspaces(
  locale: Locale = resolveRuntimeLocale(),
): WorkspaceMeta[] {
  return DEMO_WORKSPACES_BY_LOCALE[locale].map((w) => ({ ...w }))
}
