import type { NoteChain } from '../../types'

const BASE_ESTIMATED_HEIGHT_PX = 76
const ESTIMATED_LINE_HEIGHT_PX = 20
const ESTIMATED_CHARS_PER_LINE = 26
const ESTIMATED_IMAGE_HEIGHT_PX = 136
const ESTIMATED_METADATA_HEIGHT_PX = 28
const DEFAULT_COLUMN_GAP_PX = 16
const INITIAL_ROWS_PER_CHUNK = 8
const LOAD_MORE_ROWS_PER_CHUNK = 4
const MIN_INITIAL_VISIBLE_COUNT = 24
const MIN_LOAD_MORE_COUNT = 12
const PREFETCH_TRAILING_ROWS = 2
const DEFAULT_SCROLL_MARGIN_RATIO = 0.1

/**
 * 2 つの文字列配列の内容が完全一致するか判定する（`<For>` 用の参照等価チェック）。
 */
export function sameStringArray(
  a: string[] | undefined,
  b: string[],
): boolean {
  if (!a || a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false
  }
  return true
}

/**
 * 可視領域の上下マージン（既定 10%）を保って対象要素を収めるためのスクロール位置を算出する。
 * すでに安全帯内に収まっている場合や移動不要時は null を返す。
 */
export function computeScrollTopWithMargin(
  itemTopInViewport: number,
  itemHeight: number,
  viewportTopInViewport: number,
  viewportHeight: number,
  currentScrollTop: number,
  scrollHeight: number,
  marginRatio = DEFAULT_SCROLL_MARGIN_RATIO,
): number | null {
  if (viewportHeight <= 0) return null
  const maxScrollTop = Math.max(0, scrollHeight - viewportHeight)
  const margin = viewportHeight * marginRatio
  const safeTop = margin
  const safeBottom = viewportHeight - margin
  const safeHeight = safeBottom - safeTop

  const relativeTop = itemTopInViewport - viewportTopInViewport
  const relativeBottom = relativeTop + itemHeight

  let delta: number
  if (itemHeight > safeHeight) {
    if (relativeTop < safeTop || relativeTop > safeBottom) {
      delta = relativeTop - safeTop
    } else {
      return null
    }
  } else if (relativeTop < safeTop) {
    delta = relativeTop - safeTop
  } else if (relativeBottom > safeBottom) {
    delta = relativeBottom - safeBottom
  } else {
    return null
  }

  const nextScrollTop = Math.max(
    0,
    Math.min(maxScrollTop, currentScrollTop + delta),
  )
  if (Math.abs(nextScrollTop - currentScrollTop) < 0.5) {
    return null
  }
  return Math.round(nextScrollTop)
}

/**
 * 指定 ID のチェーンが描画済み通常グループ末尾付近（残り数行以内）にあるか判定する。
 */
export function shouldPrefetchNextBatch(
  visibleNormalChains: readonly NoteChain[],
  totalNormalCount: number,
  columnCount: number,
  focusedItemId: string | null,
): boolean {
  if (!focusedItemId) return false
  if (visibleNormalChains.length >= totalNormalCount) return false
  const index = visibleNormalChains.findIndex(
    (chain) => chain[0]?.id === focusedItemId,
  )
  if (index < 0) return false
  const thresholdCount =
    Math.max(1, Math.floor(columnCount)) * PREFETCH_TRAILING_ROWS
  return visibleNormalChains.length - 1 - index <= thresholdCount
}

/**
 * 列数に応じた初期表示件数（通常付箋側）を算出する。
 */
export function getInitialVisibleCount(columnCount: number): number {
  const safeCols = Math.max(1, Math.floor(columnCount))
  return Math.max(MIN_INITIAL_VISIBLE_COUNT, safeCols * INITIAL_ROWS_PER_CHUNK)
}

/**
 * 追加読み込み時のチャンク増分（件数）を算出する。
 */
export function getLoadMoreChunkSize(columnCount: number): number {
  const safeCols = Math.max(1, Math.floor(columnCount))
  return Math.max(MIN_LOAD_MORE_COUNT, safeCols * LOAD_MORE_ROWS_PER_CHUNK)
}

/**
 * 次の表示件数を算出する（総件数を上限とする）。
 */
export function getNextVisibleCount(
  currentCount: number,
  totalCount: number,
  columnCount: number,
): number {
  const safeTotal = Math.max(0, totalCount)
  const base = Math.max(0, currentCount)
  return Math.min(safeTotal, base + getLoadMoreChunkSize(columnCount))
}

/**
 * 未計測の付箋チェーンに対する概算高さ（px）を算出する。
 */
export function estimateChainHeight(chain: NoteChain): number {
  const head = chain[0]
  if (!head) return BASE_ESTIMATED_HEIGHT_PX

  const lines = head.content.split('\n')
  const estimatedLines = lines.reduce(
    (sum, line) =>
      sum + Math.max(1, Math.ceil(line.length / ESTIMATED_CHARS_PER_LINE)),
    0,
  )
  const textHeight = estimatedLines * ESTIMATED_LINE_HEIGHT_PX
  const imageHeight = head.image_id ? ESTIMATED_IMAGE_HEIGHT_PX : 0
  const hasMetadata = chain.length > 1 || head.is_pinned || head.tags.length > 0
  const metadataHeight = hasMetadata ? ESTIMATED_METADATA_HEIGHT_PX : 0

  return BASE_ESTIMATED_HEIGHT_PX + textHeight + imageHeight + metadataHeight
}

/**
 * 各列の累積高さが最も低い列を優先して付箋チェーンを振り分ける。
 * 単一列（columnCount <= 1）の場合は先頭列へ順番通り配置する。
 */
export function distributeChainsToColumns(
  chains: NoteChain[],
  columnCount: number,
  measuredHeights: ReadonlyMap<string, number>,
  gapPx = DEFAULT_COLUMN_GAP_PX,
): NoteChain[][] {
  const safeColumnCount = Math.max(1, Math.floor(columnCount))
  if (safeColumnCount === 1) {
    return [chains]
  }

  const columns: NoteChain[][] = Array.from(
    { length: safeColumnCount },
    () => [],
  )
  const columnHeights = new Array<number>(safeColumnCount).fill(0)

  for (const chain of chains) {
    let targetCol = 0
    let minHeight = columnHeights[0]

    for (let col = 1; col < safeColumnCount; col += 1) {
      if (columnHeights[col] < minHeight) {
        minHeight = columnHeights[col]
        targetCol = col
      }
    }

    columns[targetCol].push(chain)

    const id = chain[0]?.id
    const measured = id !== undefined ? measuredHeights.get(id) : undefined
    const itemHeight =
      measured !== undefined && measured > 0
        ? measured
        : estimateChainHeight(chain)

    columnHeights[targetCol] +=
      (columns[targetCol].length > 1 ? gapPx : 0) + itemHeight
  }

  return columns
}
