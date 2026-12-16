export interface ThreeColumnCardPosition {
  x: number
  y: number
}

export interface ComputeColumnCardPositionsInput {
  seedKey: string
  side: 'prev' | 'next'
  count: number
  columnWidth: number
  columnHeight: number
  cardWidth: number
  cardHeight: number
  gap?: number
}

export interface WireConnectionGeometry {
  x1: number
  y1: number
  x2: number
  y2: number
  path: string
}

/**
 * 文字列シードから FNV-1a で 32bit 符号なし整数ハッシュを生成する。
 */
export function hashSeed(seed: string): number {
  let hash = 2166136261
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

/**
 * 決定的擬似乱数生成器（Mulberry32）を作成する。
 */
export function createDeterministicRng(seed: string): () => number {
  let state = hashSeed(seed) || 1
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * PC 3 カラム左右列のカード配置座標を算出する。
 * - X 座標はフォーカス中のカード ID 等をシードとした決定的擬似乱数で算出する
 * - Y 座標はスクロールなしで収まるよう均等配分（重なり時は最小露出幅を確保）する
 */
export function computeColumnCardPositions({
  seedKey,
  side,
  count,
  columnWidth,
  columnHeight,
  cardWidth,
  cardHeight,
  gap = 12,
}: ComputeColumnCardPositionsInput): ThreeColumnCardPosition[] {
  if (count <= 0) return []

  const usableWidth = Math.max(0, columnWidth - cardWidth)
  const usableHeight = Math.max(0, columnHeight - cardHeight)
  const rng = createDeterministicRng(`${seedKey}:${side}`)

  const naturalTotalHeight = count * cardHeight + (count - 1) * gap
  const fitsWithoutOverlap = naturalTotalHeight <= columnHeight

  const positions: ThreeColumnCardPosition[] = []
  let prevOffsetRatio = -1

  for (let i = 0; i < count; i += 1) {
    let ratio = rng()
    if (
      count > 1 &&
      prevOffsetRatio >= 0 &&
      Math.abs(ratio - prevOffsetRatio) < 0.14
    ) {
      ratio = (ratio + 0.37) % 1
    }
    prevOffsetRatio = ratio
    const x = Math.round(ratio * usableWidth)

    let y: number
    if (count === 1) {
      y = Math.round(usableHeight / 2)
    } else if (fitsWithoutOverlap) {
      const startY = Math.round((columnHeight - naturalTotalHeight) / 2)
      y = startY + i * (cardHeight + gap)
    } else {
      const step = usableHeight / (count - 1)
      y = Math.round(i * step)
    }

    positions.push({ x, y })
  }

  return positions
}

/**
 * 連結カードと中央カード間のベジェ曲線 SVG パスを算出する。
 */
export function computeWireConnection(
  side: 'prev' | 'next',
  stageRect: { left: number; top: number },
  centerRect: { left: number; top: number; width: number; height: number },
  linkedRect: { left: number; top: number; width: number; height: number },
): WireConnectionGeometry {
  const x1 =
    side === 'prev'
      ? linkedRect.left + linkedRect.width - stageRect.left
      : centerRect.left + centerRect.width - stageRect.left
  const y1 =
    side === 'prev'
      ? linkedRect.top + linkedRect.height / 2 - stageRect.top
      : centerRect.top + centerRect.height / 2 - stageRect.top

  const x2 =
    side === 'prev'
      ? centerRect.left - stageRect.left
      : linkedRect.left - stageRect.left
  const y2 =
    side === 'prev'
      ? centerRect.top + centerRect.height / 2 - stageRect.top
      : linkedRect.top + linkedRect.height / 2 - stageRect.top

  const dx = x2 - x1
  const c1x = x1 + dx * 0.5
  const c2x = x1 + dx * 0.5
  const path = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${c1x.toFixed(1)} ${y1.toFixed(1)}, ${c2x.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`

  return { x1, y1, x2, y2, path }
}
