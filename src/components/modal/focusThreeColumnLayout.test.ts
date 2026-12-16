import { describe, expect, it } from 'vitest'
import {
  computeColumnCardPositions,
  computeWireConnection,
} from './focusThreeColumnLayout'

describe('focusThreeColumnLayout', () => {
  it('同一シードでは毎回同じ決定的 X オフセットを算出し、カラム幅内に収める', () => {
    const first = computeColumnCardPositions({
      seedKey: 'center-note-1',
      side: 'prev',
      count: 4,
      columnWidth: 320,
      columnHeight: 500,
      cardWidth: 220,
      cardHeight: 78,
    })
    const second = computeColumnCardPositions({
      seedKey: 'center-note-1',
      side: 'prev',
      count: 4,
      columnWidth: 320,
      columnHeight: 500,
      cardWidth: 220,
      cardHeight: 78,
    })

    expect(first).toEqual(second)
    expect(first).toHaveLength(4)
    for (const pos of first) {
      expect(pos.x).toBeGreaterThanOrEqual(0)
      expect(pos.x).toBeLessThanOrEqual(100)
    }
  })

  it('カード件数が多く重なりが生じる場合でも最小露出幅を確保して均等配分する', () => {
    const positions = computeColumnCardPositions({
      seedKey: 'center-note-2',
      side: 'next',
      count: 10,
      columnWidth: 300,
      columnHeight: 400,
      cardWidth: 200,
      cardHeight: 78,
    })

    expect(positions).toHaveLength(10)
    expect(positions[0]?.y).toBe(0)
    expect(positions[9]?.y).toBe(400 - 78)
    for (let i = 1; i < positions.length; i += 1) {
      expect(positions[i]!.y).toBeGreaterThan(positions[i - 1]!.y)
    }
  })

  it('computeWireConnection は prev/next それぞれ正しい端点をベジェ曲線で結ぶ', () => {
    const stage = { left: 100, top: 50 }
    const center = { left: 400, top: 200, width: 380, height: 120 }
    const prevLinked = { left: 120, top: 100, width: 200, height: 80 }
    const nextLinked = { left: 840, top: 250, width: 200, height: 80 }

    const prevWire = computeWireConnection('prev', stage, center, prevLinked)
    expect(prevWire.x1).toBe(220)
    expect(prevWire.y1).toBe(90)
    expect(prevWire.x2).toBe(300)
    expect(prevWire.y2).toBe(210)
    expect(prevWire.path).toContain('M 220.0 90.0 C')

    const nextWire = computeWireConnection('next', stage, center, nextLinked)
    expect(nextWire.x1).toBe(680)
    expect(nextWire.y1).toBe(210)
    expect(nextWire.x2).toBe(740)
    expect(nextWire.y2).toBe(240)
    expect(nextWire.path).toContain('M 680.0 210.0 C')
  })
})
