import { describe, expect, it } from 'vitest'
import {
  canElementScroll,
  canElementScrollInDirection,
  isScrollableOverflow,
  shouldPreventBackdropTouchMove,
  shouldPreventBackdropWheel,
  type ComputedOverflowLike,
  type ScrollableElementLike,
} from './scrollLockUtils'

interface MockElement extends ScrollableElementLike {
  overflowY: string
  overflowX: string
}

function makeMockElement(
  overrides: Partial<MockElement> = {},
): MockElement {
  return {
    scrollTop: 0,
    scrollLeft: 0,
    scrollHeight: 100,
    clientHeight: 100,
    scrollWidth: 100,
    clientWidth: 100,
    overflowY: 'visible',
    overflowX: 'visible',
    parentElement: null,
    ...overrides,
  }
}

const getMockOverflow = (el: MockElement): ComputedOverflowLike => ({
  overflowY: el.overflowY,
  overflowX: el.overflowX,
})

describe('isScrollableOverflow', () => {
  it('auto / scroll / overlay をスクロール可能と判定する', () => {
    expect(isScrollableOverflow('auto')).toBe(true)
    expect(isScrollableOverflow('scroll')).toBe(true)
    expect(isScrollableOverflow('overlay')).toBe(true)
    expect(isScrollableOverflow('visible')).toBe(false)
    expect(isScrollableOverflow('hidden')).toBe(false)
    expect(isScrollableOverflow('clip')).toBe(false)
  })
})

describe('canElementScroll', () => {
  it('overflow が auto かつ内容がはみ出ている場合のみ true を返す', () => {
    const scrollableY = makeMockElement({
      overflowY: 'auto',
      scrollHeight: 300,
      clientHeight: 100,
    })
    const notOverflowing = makeMockElement({
      overflowY: 'auto',
      scrollHeight: 100,
      clientHeight: 100,
    })
    const hiddenOverflow = makeMockElement({
      overflowY: 'hidden',
      scrollHeight: 300,
      clientHeight: 100,
    })

    expect(canElementScroll(scrollableY, getMockOverflow)).toBe(true)
    expect(canElementScroll(notOverflowing, getMockOverflow)).toBe(false)
    expect(canElementScroll(hiddenOverflow, getMockOverflow)).toBe(false)
  })
})

describe('canElementScrollInDirection', () => {
  it('上下のスクロール端を判定する', () => {
    const atTop = makeMockElement({
      overflowY: 'auto',
      scrollTop: 0,
      scrollHeight: 300,
      clientHeight: 100,
    })
    expect(canElementScrollInDirection(atTop, 0, -10, getMockOverflow)).toBe(
      false,
    )
    expect(canElementScrollInDirection(atTop, 0, 10, getMockOverflow)).toBe(
      true,
    )

    const atBottom = makeMockElement({
      overflowY: 'auto',
      scrollTop: 200,
      scrollHeight: 300,
      clientHeight: 100,
    })
    expect(canElementScrollInDirection(atBottom, 0, 10, getMockOverflow)).toBe(
      false,
    )
    expect(
      canElementScrollInDirection(atBottom, 0, -10, getMockOverflow),
    ).toBe(true)
  })
})

describe('shouldPreventBackdropWheel', () => {
  it('allowInnerScroll=false の場合は常に true を返す', () => {
    const container = makeMockElement({
      overflowY: 'auto',
      scrollHeight: 300,
      clientHeight: 100,
    })
    expect(
      shouldPreventBackdropWheel({
        target: container,
        container,
        deltaX: 0,
        deltaY: 20,
        allowInnerScroll: false,
        getOverflow: getMockOverflow,
      }),
    ).toBe(true)
  })

  it('子要素またはコンテナが該当方向にスクロール可能な場合は false を返し、端に到達したら true を返す', () => {
    const container = makeMockElement({ overflowY: 'visible' })
    const innerScroll = makeMockElement({
      overflowY: 'auto',
      scrollTop: 0,
      scrollHeight: 400,
      clientHeight: 200,
      parentElement: container,
    })
    const leaf = makeMockElement({ parentElement: innerScroll })

    expect(
      shouldPreventBackdropWheel({
        target: leaf,
        container,
        deltaX: 0,
        deltaY: 24,
        allowInnerScroll: true,
        getOverflow: getMockOverflow,
      }),
    ).toBe(false)

    // 上端でさらに上方向へホイールした場合は背後スクロールを防ぐため true
    expect(
      shouldPreventBackdropWheel({
        target: leaf,
        container,
        deltaX: 0,
        deltaY: -24,
        allowInnerScroll: true,
        getOverflow: getMockOverflow,
      }),
    ).toBe(true)
  })

  it('container 自体の外側には遡らず、container までで判定を止める', () => {
    const outsideMain = makeMockElement({
      overflowY: 'auto',
      scrollTop: 50,
      scrollHeight: 1000,
      clientHeight: 500,
    })
    const overlay = makeMockElement({
      overflowY: 'visible',
      parentElement: outsideMain,
    })

    expect(
      shouldPreventBackdropWheel({
        target: overlay,
        container: overlay,
        deltaX: 0,
        deltaY: 20,
        allowInnerScroll: true,
        getOverflow: getMockOverflow,
      }),
    ).toBe(true)
  })
})

describe('shouldPreventBackdropTouchMove', () => {
  it('allowInnerScroll=true でも内部にスクロール可能領域がなければ true を返す', () => {
    const container = makeMockElement({ overflowY: 'visible' })
    const card = makeMockElement({ parentElement: container })

    expect(
      shouldPreventBackdropTouchMove({
        target: card,
        container,
        allowInnerScroll: true,
        getOverflow: getMockOverflow,
      }),
    ).toBe(true)
  })

  it('内部にスクロール可能領域がある場合は false を返す', () => {
    const container = makeMockElement({ overflowY: 'visible' })
    const innerScroll = makeMockElement({
      overflowY: 'auto',
      scrollHeight: 300,
      clientHeight: 150,
      parentElement: container,
    })
    const item = makeMockElement({ parentElement: innerScroll })

    expect(
      shouldPreventBackdropTouchMove({
        target: item,
        container,
        allowInnerScroll: true,
        getOverflow: getMockOverflow,
      }),
    ).toBe(false)
  })
})
