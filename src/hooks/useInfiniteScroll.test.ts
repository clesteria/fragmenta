import { createRoot, createSignal } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useInfiniteScroll } from './useInfiniteScroll'

interface ObserverRecord {
  callback: IntersectionObserverCallback
  options: IntersectionObserverInit | undefined
  observed: Element[]
  disconnect: ReturnType<typeof vi.fn<() => void>>
}

function installMockIntersectionObserver() {
  const records: ObserverRecord[] = []

  class MockIntersectionObserver {
    private readonly record: ObserverRecord

    constructor(
      callback: IntersectionObserverCallback,
      options?: IntersectionObserverInit,
    ) {
      this.record = {
        callback,
        options,
        observed: [],
        disconnect: vi.fn(),
      }
      records.push(this.record)
    }

    observe(el: Element) {
      this.record.observed.push(el)
    }

    unobserve() {}

    disconnect() {
      this.record.disconnect()
    }

    takeRecords(): IntersectionObserverEntry[] {
      return []
    }
  }

  vi.stubGlobal(
    'IntersectionObserver',
    MockIntersectionObserver as unknown as typeof IntersectionObserver,
  )
  return records
}

function flushMicrotasks() {
  return new Promise<void>((resolve) => setTimeout(resolve, 0))
}

describe('useInfiniteScroll', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('root 未指定時はビューポート基準で監視し、交差で onLoadMore を呼び dispose で disconnect する', async () => {
    const records = installMockIntersectionObserver()
    const sentinelEl = {} as Element
    const onLoadMore = vi.fn()

    let dispose: () => void = () => {}
    createRoot((d) => {
      dispose = d
      useInfiniteScroll({
        hasMore: () => true,
        onLoadMore,
        sentinel: () => sentinelEl,
      })
    })

    await flushMicrotasks()
    expect(records).toHaveLength(1)
    expect(records[0].options?.root).toBeNull()
    expect(records[0].options?.rootMargin).toBe('800px 0px')
    expect(records[0].observed).toEqual([sentinelEl])

    records[0].callback(
      [{ isIntersecting: false } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    )
    expect(onLoadMore).not.toHaveBeenCalled()

    records[0].callback(
      [{ isIntersecting: true } as IntersectionObserverEntry],
      {} as IntersectionObserver,
    )
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    dispose()
    expect(records[0].disconnect).toHaveBeenCalledTimes(1)
  })

  it('root 指定時はそのスクロールコンテナ要素と rootMargin を IntersectionObserver へ渡す', async () => {
    const records = installMockIntersectionObserver()
    const rootEl = {} as Element
    const sentinelEl = {} as Element
    const [version, setVersion] = createSignal(0)

    let dispose: () => void = () => {}
    createRoot((d) => {
      dispose = d
      useInfiniteScroll({
        hasMore: () => true,
        onLoadMore: vi.fn(),
        sentinel: () => sentinelEl,
        root: () => rootEl,
        rootMargin: '240px 0px',
        version,
      })
    })

    await flushMicrotasks()
    expect(records).toHaveLength(1)
    expect(records[0].options?.root).toBe(rootEl)
    expect(records[0].options?.rootMargin).toBe('240px 0px')

    // version 変更で既存 observer を disconnect して再登録する
    setVersion(1)
    await flushMicrotasks()
    expect(records[0].disconnect).toHaveBeenCalledTimes(1)
    expect(records).toHaveLength(2)
    expect(records[1].options?.root).toBe(rootEl)

    dispose()
    expect(records[1].disconnect).toHaveBeenCalledTimes(1)
  })

  it('IntersectionObserver 非対応時は onFallbackLoadAll を呼び出す', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const onFallbackLoadAll = vi.fn()

    let dispose: () => void = () => {}
    createRoot((d) => {
      dispose = d
      useInfiniteScroll({
        hasMore: () => true,
        onLoadMore: vi.fn(),
        sentinel: () => ({}) as Element,
        onFallbackLoadAll,
      })
    })

    await flushMicrotasks()
    expect(onFallbackLoadAll).toHaveBeenCalledTimes(1)
    dispose()
  })

  it('hasMore が false の場合は監視を開始しない', async () => {
    const records = installMockIntersectionObserver()
    const onFallbackLoadAll = vi.fn()

    let dispose: () => void = () => {}
    createRoot((d) => {
      dispose = d
      useInfiniteScroll({
        hasMore: () => false,
        onLoadMore: vi.fn(),
        sentinel: () => ({}) as Element,
        onFallbackLoadAll,
      })
    })

    await flushMicrotasks()
    expect(records).toHaveLength(0)
    expect(onFallbackLoadAll).not.toHaveBeenCalled()
    dispose()
  })
})
