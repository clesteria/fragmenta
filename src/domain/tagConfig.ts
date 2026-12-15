import type { TagConfig } from '../types'

/**
 * 生の tag_configs 配列を正規化する。
 * - 不正要素を除外し、タグ名をトリム・大小文字無視で重複排除する
 * - ピン留めされていない不要エントリ（is_pinned !== true）を除去し、JSON の肥大化を防ぐ
 * - sort_order 昇順に並べ、0 始まりの連番を振り直す
 */
export function normalizeTagConfigs(raw: unknown[]): TagConfig[] {
  const seen = new Set<string>()
  const valid: TagConfig[] = []

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const obj = item as Record<string, unknown>
    if (typeof obj.name !== 'string') continue
    const name = obj.name.trim()
    if (!name) continue
    if (obj.is_pinned !== true) continue

    const key = name.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)

    valid.push({
      name,
      is_pinned: true,
      sort_order:
        typeof obj.sort_order === 'number' && Number.isFinite(obj.sort_order)
          ? obj.sort_order
          : Number.MAX_SAFE_INTEGER,
    })
  }

  valid.sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))

  return valid.map((item, index) => ({
    name: item.name,
    is_pinned: true,
    sort_order: index,
  }))
}

/**
 * 指定タグ群のピン留め状態を一括で切り替える。
 */
export function setTagsPinned(
  configs: TagConfig[],
  tagNames: string[],
  pinned: boolean,
): TagConfig[] {
  const normalized = normalizeTagConfigs(configs)
  const targetKeys = new Set(
    tagNames.map((n) => n.trim().toLowerCase()).filter(Boolean),
  )
  if (targetKeys.size === 0) return normalized

  if (!pinned) {
    return normalizeTagConfigs(
      normalized.filter((c) => !targetKeys.has(c.name.toLowerCase())),
    )
  }

  const existingKeys = new Set(normalized.map((c) => c.name.toLowerCase()))
  const next = [...normalized]
  let nextOrder = next.length

  for (const rawName of tagNames) {
    const name = rawName.trim()
    if (!name) continue
    const key = name.toLowerCase()
    if (existingKeys.has(key)) continue
    existingKeys.add(key)
    next.push({
      name,
      is_pinned: true,
      sort_order: nextOrder,
    })
    nextOrder += 1
  }

  return normalizeTagConfigs(next)
}

/**
 * ピン留め済みタグの並び順を 1 つ上（up）または下（down）へ移動する。
 */
export function movePinnedTagOrder(
  configs: TagConfig[],
  tagName: string,
  direction: 'up' | 'down',
): TagConfig[] {
  const normalized = normalizeTagConfigs(configs)
  const key = tagName.trim().toLowerCase()
  const idx = normalized.findIndex((c) => c.name.toLowerCase() === key)
  if (idx === -1) return normalized

  const targetIdx = direction === 'up' ? idx - 1 : idx + 1
  if (targetIdx < 0 || targetIdx >= normalized.length) return normalized

  const reordered = [...normalized]
  const [moved] = reordered.splice(idx, 1)
  reordered.splice(targetIdx, 0, moved)

  return reordered.map((item, index) => ({
    ...item,
    sort_order: index,
  }))
}

/**
 * 指定タグ群を tag_configs から除去する（タグ削除時の整合性処理用）。
 */
export function removeTagConfigs(
  configs: TagConfig[],
  tagNames: string[],
): TagConfig[] {
  return setTagsPinned(configs, tagNames, false)
}

/**
 * タグ名変更時に tag_configs 内の該当タグ名を更新する（ピン留め・sort_order は維持）。
 */
export function renameTagConfig(
  configs: TagConfig[],
  oldName: string,
  newName: string,
): TagConfig[] {
  const oldKey = oldName.trim().toLowerCase()
  const trimmedNew = newName.trim()
  if (!oldKey || !trimmedNew) return normalizeTagConfigs(configs)

  const updated = configs.map((c) =>
    c.name.trim().toLowerCase() === oldKey ? { ...c, name: trimmedNew } : c,
  )
  return normalizeTagConfigs(updated)
}
