import type { WorkspaceMeta } from '../types'

export const SAMPLE_WORKSPACES: WorkspaceMeta[] = [
  {
    id: 'ws-guide',
    name: '使い方・基本操作',
    icon: 'book-open',
    syncFilePath: 'data/ws-guide.json',
    updatedAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: 'ws-settings',
    name: '設定詳細・連携',
    icon: 'globe',
    syncFilePath: 'data/ws-settings.json',
    updatedAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: 'ws-dev',
    name: '開発ナレッジ（サンプル）',
    icon: 'code',
    syncFilePath: 'data/ws-dev.json',
    updatedAt: '2026-11-22T00:00:00.000Z',
  },
  {
    id: 'ws-log',
    name: '日常ログ（マイクロブログ例）',
    icon: 'sparkles',
    syncFilePath: 'data/ws-log.json',
    updatedAt: '2026-11-22T00:00:00.000Z',
    showNoteDate: true,
    noteDateFormat: '%Y/%m/%d(%a) %H:%M',
    readOnlySortBy: 'created_at_desc',
  },
]
