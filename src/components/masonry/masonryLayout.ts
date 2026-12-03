import type { NoteChain } from '../../types'

const BASE_ESTIMATED_HEIGHT_PX = 76
const ESTIMATED_LINE_HEIGHT_PX = 20
const ESTIMATED_CHARS_PER_LINE = 26
const ESTIMATED_IMAGE_HEIGHT_PX = 180
const ESTIMATED_METADATA_HEIGHT_PX = 28
const DEFAULT_COLUMN_GAP_PX = 16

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
  const hasMetadata =
    chain.length > 1 || head.is_pinned || head.tags.length > 0
  const metadataHeight = hasMetadata ? ESTIMATED_METADATA_HEIGHT_PX : 0

  return (
    BASE_ESTIMATED_HEIGHT_PX + textHeight + imageHeight + metadataHeight
  )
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
