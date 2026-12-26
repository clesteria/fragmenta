import { resolveRuntimeLocale, type Locale } from '../domain/i18n'
import type { Note, Tag, WorkspaceMeta } from '../types'

const LOCAL_USER_ID = 'local-user'

export const INITIAL_WORKSPACE_ID = 'deleteme'

export interface InitialSeedBundle {
  tags: Tag[]
  notes: Note[]
}

function tagById(id: string, pool: Tag[]): Tag {
  const found = pool.find((t) => t.id === id)
  if (!found) {
    throw new Error(`Initial tag not found: ${id}`)
  }
  return found
}

const INITIAL_WORKSPACES_JA: WorkspaceMeta[] = [
  {
    id: INITIAL_WORKSPACE_ID,
    name: 'Tutorial',
    icon: 'guide',
    syncFilePath: `${INITIAL_WORKSPACE_ID}/notes.json`,
    updatedAt: '2026-12-25T09:00:00.000Z',
  },
]

const INITIAL_WORKSPACES_EN: WorkspaceMeta[] = [
  {
    id: INITIAL_WORKSPACE_ID,
    name: 'Tutorial',
    icon: 'guide',
    syncFilePath: `${INITIAL_WORKSPACE_ID}/notes.json`,
    updatedAt: '2026-12-25T09:00:00.000Z',
  },
]

const INITIAL_WORKSPACES_BY_LOCALE: Record<Locale, WorkspaceMeta[]> = {
  en: INITIAL_WORKSPACES_EN,
  ja: INITIAL_WORKSPACES_JA,
}

const INITIAL_TAGS_JA: Tag[] = [
  { id: 'tag-concept', user_id: LOCAL_USER_ID, name: '基本概念' },
  { id: 'tag-settings', user_id: LOCAL_USER_ID, name: '設定' },
]

const INITIAL_NOTES_JA: Note[] = [
  {
    id: 'guide-schema-backup-notice',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**重要: スキーマ変更とバックアップ**\n\n本アプリは自動マイグレーションを保証せず、ローカル・リモート双方に破壊的変更が入る場合があります。更新前は、必ず `Export` でバックアップを取得してください。',
    color: 'amber',
    is_pinned: true,
    created_at: '2026-12-25T09:00:00.000Z',
    updated_at: '2026-12-25T09:00:00.000Z',
    tags: [tagById('tag-settings', INITIAL_TAGS_JA)],
  },
  {
    id: 'guide-welcome',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**fragmenta の基本概念**\n\n1 枚あたり **256 文字まで**の短い Card で思考を書き留め、Tag・Color・Chain（連結）で知識を束ねる個人用カードアプリです。',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-10T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-concept', INITIAL_TAGS_JA)],
  },
  {
    id: 'guide-start-workspace',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Workspace の追加と整理**\n\n実際に使い始める際は、左上の Workspace メニューから新しい Workspace を追加して Card を書き留めてください。初期状態の Workspace は不要になったら削除して問題ありません。',
    color: 'purple',
    is_pinned: true,
    created_at: '2026-11-10T09:15:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-concept', INITIAL_TAGS_JA),
      tagById('tag-settings', INITIAL_TAGS_JA),
    ],
  },
]

const INITIAL_TAGS_EN: Tag[] = [
  { id: 'tag-concept', user_id: LOCAL_USER_ID, name: 'Concepts' },
  { id: 'tag-settings', user_id: LOCAL_USER_ID, name: 'Settings' },
]

const INITIAL_NOTES_EN: Note[] = [
  {
    id: 'guide-schema-backup-notice',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Notice: Schema Changes & Backups**\n\nAutomatic migrations are not guaranteed, and breaking schema changes may affect local or remote data. Always back up with `Export` before upgrading.',
    color: 'amber',
    is_pinned: true,
    created_at: '2026-12-25T09:00:00.000Z',
    updated_at: '2026-12-25T09:00:00.000Z',
    tags: [tagById('tag-settings', INITIAL_TAGS_EN)],
  },
  {
    id: 'guide-welcome',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**fragmenta Core Concepts**\n\nA personal card app for capturing thoughts in short Cards (**up to 256 chars**) and organizing knowledge with Tags, Colors, and Chains.',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-10T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-concept', INITIAL_TAGS_EN)],
  },
  {
    id: 'guide-start-workspace',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Adding & Managing Workspaces**\n\nAdd a new Workspace from the top-left menu and write your Cards there. Feel free to delete the initial Workspace whenever you no longer need it.',
    color: 'purple',
    is_pinned: true,
    created_at: '2026-11-10T09:15:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-concept', INITIAL_TAGS_EN),
      tagById('tag-settings', INITIAL_TAGS_EN),
    ],
  },
]

const INITIAL_SEED_BY_LOCALE: Record<Locale, InitialSeedBundle> = {
  ja: { tags: INITIAL_TAGS_JA, notes: INITIAL_NOTES_JA },
  en: { tags: INITIAL_TAGS_EN, notes: INITIAL_NOTES_EN },
}

/**
 * 通常ビルド初回起動時の初期ワークスペース定義一覧を返す。
 */
export function getInitialWorkspaces(
  locale: Locale = resolveRuntimeLocale(),
): WorkspaceMeta[] {
  return INITIAL_WORKSPACES_BY_LOCALE[locale].map((w) => ({ ...w }))
}

/**
 * 指定されたワークスペース ID とロケールに対応する通常ビルド用初期データを返す。
 */
export function getInitialSeedData(
  workspaceId: string,
  locale: Locale = resolveRuntimeLocale(),
): InitialSeedBundle {
  if (workspaceId !== INITIAL_WORKSPACE_ID) {
    return { tags: [], notes: [] }
  }
  const seed = INITIAL_SEED_BY_LOCALE[locale]
  return {
    tags: seed.tags.map((t) => ({ ...t })),
    notes: seed.notes.map((n) => ({
      ...n,
      next_note_ids: [...n.next_note_ids],
      tags: [...n.tags],
    })),
  }
}
