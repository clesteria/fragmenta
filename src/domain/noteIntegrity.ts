import type { NoteColor } from '../types'
import { deduplicateIds } from './chain'
import { getLocalizedText, type Locale, type LocalizedText } from './i18n'
import { validateSafeImageId } from './image'
import { createLocalizedError } from './localizedError'

/** 許可される付箋背景色の集合 */
const VALID_NOTE_COLORS: ReadonlySet<NoteColor> = new Set<NoteColor>([
  'default',
  'red',
  'amber',
  'green',
  'blue',
  'purple',
  'gray',
])

/**
 * 付箋の背景色（color）を検証・正規化する。
 * - null / undefined は未指定（null）のまま維持する
 * - 許可されない不正値の場合は既定色 `'default'` へフォールバックし `repaired: true` を返す
 */
export function normalizeNoteColor(color: unknown): {
  color: NoteColor | null
  repaired: boolean
} {
  if (color === null || color === undefined) {
    return { color: null, repaired: false }
  }
  if (typeof color === 'string' && VALID_NOTE_COLORS.has(color as NoteColor)) {
    return { color: color as NoteColor, repaired: false }
  }
  return { color: 'default', repaired: true }
}

const ISO_DATE_PATTERN =
  /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/

/**
 * 値が有効な日付文字列（ISO 8601 形式かつ Date.parse で解釈可能）か判定する。
 */
export function isValidIsoDateString(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const trimmed = value.trim()
  if (!ISO_DATE_PATTERN.test(trimmed)) return false
  return !Number.isNaN(Date.parse(trimmed))
}

/**
 * 既存ストレージ読込時の付箋日付を救済する。
 * - 両方有効ならそのまま返す
 * - 片方のみ有効なら、不正な方へ有効な方の日付を引き継ぐ
 * - 両方不正な場合のみ fallbackNow を両方へ設定する
 */
export function resolveRescuedNoteDates(
  rawCreatedAt: unknown,
  rawUpdatedAt: unknown,
  fallbackNow: string = new Date().toISOString(),
): {
  created_at: string
  updated_at: string
  repaired: boolean
} {
  const createdValid = isValidIsoDateString(rawCreatedAt)
  const updatedValid = isValidIsoDateString(rawUpdatedAt)

  if (createdValid && updatedValid) {
    return {
      created_at: rawCreatedAt,
      updated_at: rawUpdatedAt,
      repaired: false,
    }
  }
  if (createdValid) {
    return {
      created_at: rawCreatedAt,
      updated_at: rawCreatedAt,
      repaired: true,
    }
  }
  if (updatedValid) {
    return {
      created_at: rawUpdatedAt,
      updated_at: rawUpdatedAt,
      repaired: true,
    }
  }
  return {
    created_at: fallbackNow,
    updated_at: fallbackNow,
    repaired: true,
  }
}

/**
 * 付箋に紐づくタグ名配列を正規化する。
 * 配列でない場合は空配列を返し、非文字列・空白のみの要素を除去し、大小文字無視で重複排除する。
 */
export function normalizeNoteTagNames(rawTags: unknown): string[] {
  if (!Array.isArray(rawTags)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of rawTags) {
    if (typeof raw !== 'string') continue
    const trimmed = raw.trim()
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    result.push(trimmed)
  }
  return result
}

/**
 * グラフ内で `targetId` から `startId` へ到達可能か（追加すると閉路ができるか）を BFS で判定する。
 */
function canReachNode(
  adjacency: ReadonlyMap<string, string[]>,
  startId: string,
  targetId: string,
): boolean {
  if (startId === targetId) return true
  const visited = new Set<string>([startId])
  const queue: string[] = [startId]
  while (queue.length > 0) {
    const current = queue.shift()!
    const neighbors = adjacency.get(current)
    if (!neighbors) continue
    for (const next of neighbors) {
      if (next === targetId) return true
      if (!visited.has(next)) {
        visited.add(next)
        queue.push(next)
      }
    }
  }
  return false
}

/**
 * 付箋配列の `next_note_ids` について参照整合（存在しない ID の除去）および
 * 自己参照・循環参照の検出・除去を行う。
 */
export function sanitizeNoteGraphLinks<
  T extends { id: string; next_note_ids: unknown },
>(
  notes: readonly T[],
): {
  notes: Array<Omit<T, 'next_note_ids'> & { next_note_ids: string[] }>
  removedMissingCount: number
  removedSelfRefCount: number
  removedCycleCount: number
} {
  const validIds = new Set(notes.map((n) => n.id))
  const adjacency = new Map<string, string[]>()
  let removedMissingCount = 0
  let removedSelfRefCount = 0
  let removedCycleCount = 0

  const sanitized = notes.map((note) => {
    const rawList = Array.isArray(note.next_note_ids) ? note.next_note_ids : []
    const stringIds = rawList.filter(
      (id): id is string => typeof id === 'string' && id.trim().length > 0,
    )
    const deduped = deduplicateIds(stringIds)

    const validNextIds: string[] = []
    for (const nextId of deduped) {
      if (nextId === note.id) {
        removedSelfRefCount += 1
        continue
      }
      if (!validIds.has(nextId)) {
        removedMissingCount += 1
        continue
      }
      if (canReachNode(adjacency, nextId, note.id)) {
        removedCycleCount += 1
        continue
      }
      validNextIds.push(nextId)
      const list = adjacency.get(note.id)
      if (list) {
        list.push(nextId)
      } else {
        adjacency.set(note.id, [nextId])
      }
    }

    return {
      ...note,
      next_note_ids: validNextIds,
    }
  })

  return {
    notes: sanitized,
    removedMissingCount,
    removedSelfRefCount,
    removedCycleCount,
  }
}

/** インポート・エクスポートおよびスナップショット用の最小付箋データ形状 */
export interface RawNoteRecordLike {
  id: string
  user_id?: unknown
  content?: unknown
  color?: unknown
  is_pinned?: unknown
  sort_order?: unknown
  pinned_sort_order?: unknown
  image_id?: unknown
  next_note_ids?: unknown
  tags?: unknown
  created_at?: unknown
  updated_at?: unknown
}

/**
 * インポートデータ内の付箋配列を検証・正規化する。
 * - 不正な `color` は既定色 `'default'` へフォールバック
 * - 存在しない ID を指す `next_note_ids` や不正なタグ要素は自動削除
 * - 自己参照・循環参照および不正な日付文字列（`created_at` / `updated_at`）はエラーとして拒否する
 */
export function validateAndNormalizeImportedNotes<T extends RawNoteRecordLike>(
  rawNotes: readonly T[],
  context?: string | LocalizedText,
): Array<
  T & {
    id: string
    user_id: string
    content: string
    color: NoteColor | null
    is_pinned: boolean
    next_note_ids: string[]
    tags: string[]
    created_at: string
    updated_at: string
  }
> {
  const prefix =
    typeof context === 'string'
      ? { en: `${context}: `, ja: `${context}: ` }
      : context
        ? { en: `${context.en}: `, ja: `${context.ja}: ` }
        : { en: '', ja: '' }
  const seenIds = new Set<string>()

  const normalizedFields = rawNotes.map((raw, idx) => {
    const id = typeof raw.id === 'string' ? raw.id.trim() : ''
    if (!id) {
      throw createLocalizedError({
        en: `${prefix.en}Invalid card object id (index ${idx})`,
        ja: `${prefix.ja}Card オブジェクト（インデックス ${idx}）の id が不正です`,
      })
    }
    if (seenIds.has(id)) {
      throw createLocalizedError({
        en: `${prefix.en}Duplicate card ID "${id}"`,
        ja: `${prefix.ja}Card ID「${id}」が重複しています`,
      })
    }
    seenIds.add(id)

    if (!isValidIsoDateString(raw.created_at)) {
      throw createLocalizedError({
        en: `${prefix.en}Invalid created_at timestamp on card "${id}"`,
        ja: `${prefix.ja}Card「${id}」の created_at（作成日時）が不正です`,
      })
    }
    if (!isValidIsoDateString(raw.updated_at)) {
      throw createLocalizedError({
        en: `${prefix.en}Invalid updated_at timestamp on card "${id}"`,
        ja: `${prefix.ja}Card「${id}」の updated_at（更新日時）が不正です`,
      })
    }

    const { color } = normalizeNoteColor(raw.color)
    const tags = normalizeNoteTagNames(raw.tags)

    return {
      ...raw,
      id,
      user_id:
        typeof raw.user_id === 'string' && raw.user_id.trim()
          ? raw.user_id
          : 'byos-user',
      content: typeof raw.content === 'string' ? raw.content : '',
      color,
      is_pinned: Boolean(raw.is_pinned),
      ...(typeof raw.sort_order === 'number' && Number.isFinite(raw.sort_order)
        ? { sort_order: raw.sort_order }
        : {}),
      ...(typeof raw.pinned_sort_order === 'number' &&
      Number.isFinite(raw.pinned_sort_order)
        ? { pinned_sort_order: raw.pinned_sort_order }
        : {}),
      ...(typeof raw.image_id === 'string' && raw.image_id.trim()
        ? { image_id: raw.image_id.trim() }
        : {}),
      next_note_ids: Array.isArray(raw.next_note_ids) ? raw.next_note_ids : [],
      tags,
      created_at: raw.created_at,
      updated_at: raw.updated_at,
    }
  })

  const linkResult = sanitizeNoteGraphLinks(normalizedFields)
  if (linkResult.removedSelfRefCount > 0 || linkResult.removedCycleCount > 0) {
    throw createLocalizedError({
      en: `${prefix.en}Card chain links (next_note_ids) contain a self-reference or circular reference`,
      ja: `${prefix.ja}Card の連結設定（next_note_ids）に自己参照または循環参照が含まれています`,
    })
  }

  return linkResult.notes as unknown as Array<
    T & {
      id: string
      user_id: string
      content: string
      color: NoteColor | null
      is_pinned: boolean
      next_note_ids: string[]
      tags: string[]
      created_at: string
      updated_at: string
    }
  >
}

export interface RescueNotesResult<T> {
  notes: T[]
  warnings: string[]
  repaired: boolean
}

/**
 * 既存ストレージ（IndexedDB / localStorage）から読み込んだ生付箋配列を正規化・救済する。
 * - 不正要素（非オブジェクト・id欠落）を除外
 * - 不正な `color` は既定色 `'default'` へフォールバック
 * - 不正な `tags` / 存在しない `next_note_ids` は自動削除
 * - 自己参照・循環参照は除去し、不正な日付は片方引き継ぎまたは現在時刻へフォールバックした上で警告メッセージを返す
 */
export function rescueStoredNotes<
  T extends {
    id: string
    user_id: string
    content: string
    color: NoteColor | null
    is_pinned: boolean
    next_note_ids: string[]
    created_at: string
    updated_at: string
    sort_order?: number
    pinned_sort_order?: number
    image_id?: string | null
    tags?: string[]
    tagIds?: string[]
  },
>(
  rawNotes: unknown[],
  options: {
    now?: string
    defaultUserId?: string
    mode?: 'exported' | 'localStored'
    locale?: Locale
  } = {},
): RescueNotesResult<T> {
  const locale = options.locale ?? 'en'
  const fallbackNow = options.now ?? new Date().toISOString()
  const defaultUserId = options.defaultUserId ?? 'local-user'
  const mode = options.mode ?? 'exported'

  let repairedDatesCount = 0
  let repairedColorCount = 0
  let repairedImageIdCount = 0
  let droppedInvalidRecordCount = 0
  const seenIds = new Set<string>()
  const rescuedItems: T[] = []

  for (const raw of rawNotes) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      droppedInvalidRecordCount += 1
      continue
    }
    const obj = raw as Record<string, unknown>
    const id = typeof obj.id === 'string' ? obj.id.trim() : ''
    if (!id || seenIds.has(id)) {
      droppedInvalidRecordCount += 1
      continue
    }
    seenIds.add(id)

    const { color, repaired: colorRepaired } = normalizeNoteColor(obj.color)
    if (colorRepaired) repairedColorCount += 1

    const {
      created_at,
      updated_at,
      repaired: datesRepaired,
    } = resolveRescuedNoteDates(obj.created_at, obj.updated_at, fallbackNow)
    if (datesRepaired) repairedDatesCount += 1

    const base: Record<string, unknown> = {
      id,
      user_id:
        typeof obj.user_id === 'string' && obj.user_id.trim()
          ? obj.user_id
          : defaultUserId,
      content: typeof obj.content === 'string' ? obj.content : '',
      color,
      is_pinned: Boolean(obj.is_pinned),
      next_note_ids: Array.isArray(obj.next_note_ids) ? obj.next_note_ids : [],
      created_at,
      updated_at,
    }

    if (typeof obj.sort_order === 'number' && Number.isFinite(obj.sort_order)) {
      base.sort_order = obj.sort_order
    }
    if (
      typeof obj.pinned_sort_order === 'number' &&
      Number.isFinite(obj.pinned_sort_order)
    ) {
      base.pinned_sort_order = obj.pinned_sort_order
    }
    if (typeof obj.image_id === 'string' && obj.image_id.trim()) {
      try {
        base.image_id = validateSafeImageId(obj.image_id)
      } catch {
        // 破損ローカルキャッシュによる起動不能を防ぐため、無効な image_id のみ除去する
        repairedImageIdCount += 1
      }
    }

    if (mode === 'localStored') {
      const rawTagIds = Array.isArray(obj.tagIds) ? obj.tagIds : []
      base.tagIds = deduplicateIds(
        rawTagIds.filter((tid): tid is string => typeof tid === 'string'),
      )
    } else {
      base.tags = normalizeNoteTagNames(obj.tags)
    }

    rescuedItems.push(base as T)
  }

  const linkResult = sanitizeNoteGraphLinks(rescuedItems)
  const warnings: string[] = []
  const cycleOrSelfCount =
    linkResult.removedSelfRefCount + linkResult.removedCycleCount

  if (cycleOrSelfCount > 0) {
    warnings.push(
      getLocalizedText(locale, {
        en: `Removed ${cycleOrSelfCount} invalid chain link(s) due to self-reference or circular reference`,
        ja: `Card の連結設定に自己参照または循環参照が見つかったため ${cycleOrSelfCount} 件の不正リンクを自動解除しました`,
      }),
    )
  }
  if (repairedDatesCount > 0) {
    warnings.push(
      getLocalizedText(locale, {
        en: `Repaired invalid timestamps on ${repairedDatesCount} card(s)`,
        ja: `不正な日時データを含む Card（${repairedDatesCount} 件）を安全な日時へ自動補正しました`,
      }),
    )
  }
  if (repairedImageIdCount > 0) {
    warnings.push(
      getLocalizedText(locale, {
        en: `Removed invalid image_id on ${repairedImageIdCount} card(s)`,
        ja: `不正な image_id を含む Card（${repairedImageIdCount} 件）の画像参照を自動除去しました`,
      }),
    )
  }

  const repaired =
    repairedDatesCount > 0 ||
    repairedColorCount > 0 ||
    repairedImageIdCount > 0 ||
    droppedInvalidRecordCount > 0 ||
    linkResult.removedMissingCount > 0 ||
    cycleOrSelfCount > 0

  return {
    notes: linkResult.notes as unknown as T[],
    warnings,
    repaired,
  }
}
