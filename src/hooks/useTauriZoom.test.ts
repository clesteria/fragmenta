import { createRoot, flush } from 'solid-js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TAURI_ZOOM_STORAGE_KEY, useTauriZoom } from './useTauriZoom'

function createMemoryStorage(initial?: Record<string, string>) {
  const map = new Map<string, string>(Object.entries(initial ?? {}))
  const getItem = vi.fn((key: string) => map.get(key) ?? null)
  const setItem = vi.fn((key: string, value: string) => {
    map.set(key, value)
  })
  return { map, getItem, setItem }
}

function createMockEventTarget() {
  const listeners = new Map<string, Set<EventListener>>()
  return {
    addEventListener: vi.fn((type: string, listener: EventListener) => {
      const set = listeners.get(type) ?? new Set<EventListener>()
      set.add(listener)
      listeners.set(type, set)
    }),
    removeEventListener: vi.fn((type: string, listener: EventListener) => {
      listeners.get(type)?.delete(listener)
    }),
    dispatchKeyDown(init: KeyboardEventInit & { code: string }) {
      const event = {
        key: init.key ?? '',
        code: init.code,
        ctrlKey: init.ctrlKey ?? false,
        metaKey: init.metaKey ?? false,
        altKey: init.altKey ?? false,
        shiftKey: init.shiftKey ?? false,
        isComposing: init.isComposing ?? false,
        preventDefault: vi.fn(),
      }
      for (const listener of listeners.get('keydown') ?? []) {
        listener(event as unknown as Event)
      }
      return event
    },
  }
}

async function flushAsync(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
}

describe('useTauriZoom', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  function setup(
    initial?: Record<string, string>,
    setZoomImpl?: () => Promise<void>,
  ) {
    const storage = createMemoryStorage(initial)
    const setZoom = vi.fn(setZoomImpl ?? (async () => undefined))
    const eventTarget = createMockEventTarget()
    const unlisten = vi.fn()
    let menuHandler: ((action: string) => void) | undefined
    const listenMenuAction = vi.fn((handler: (action: string) => void) => {
      menuHandler = handler
      return unlisten
    })

    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      useTauriZoom({
        storage,
        setZoom,
        eventTarget,
        listenMenuAction,
      })
    })
    flush()

    return {
      storage,
      setZoom,
      eventTarget,
      unlisten,
      emitMenu: (action: string) => menuHandler?.(action),
      dispose,
    }
  }

  it('起動時に保存値を復元して適用し、不要な保存は行わない', () => {
    const ctx = setup({ [TAURI_ZOOM_STORAGE_KEY]: '1.2' })
    try {
      expect(ctx.storage.getItem).toHaveBeenCalledWith(TAURI_ZOOM_STORAGE_KEY)
      expect(ctx.setZoom).toHaveBeenCalledTimes(1)
      expect(ctx.setZoom).toHaveBeenCalledWith(1.2)
      expect(ctx.storage.setItem).not.toHaveBeenCalled()
    } finally {
      ctx.dispose()
    }
  })

  it('未設定・不正値の場合は初期値 1.0 を適用し、不要な保存は行わない', () => {
    const ctx = setup({ [TAURI_ZOOM_STORAGE_KEY]: '   ' })
    try {
      expect(ctx.setZoom).toHaveBeenCalledTimes(1)
      expect(ctx.setZoom).toHaveBeenCalledWith(1.0)
      expect(ctx.storage.setItem).not.toHaveBeenCalled()
    } finally {
      ctx.dispose()
    }
  })

  it('メニュー操作で倍率が変化したときのみ保存・適用し、上限・下限・同値は no-op にする', () => {
    const ctx = setup({ [TAURI_ZOOM_STORAGE_KEY]: '1.9' })
    try {
      ctx.setZoom.mockClear()

      ctx.emitMenu('zoom-in')
      expect(ctx.setZoom).toHaveBeenCalledWith(2.0)
      expect(ctx.storage.setItem).toHaveBeenCalledWith(
        TAURI_ZOOM_STORAGE_KEY,
        '2',
      )

      // 上限到達時の zoom-in は no-op
      ctx.setZoom.mockClear()
      ctx.storage.setItem.mockClear()
      ctx.emitMenu('zoom-in')
      expect(ctx.setZoom).not.toHaveBeenCalled()
      expect(ctx.storage.setItem).not.toHaveBeenCalled()

      // リセットで 1.0 へ戻り、連続リセットは no-op
      ctx.emitMenu('zoom-reset')
      expect(ctx.setZoom).toHaveBeenCalledWith(1.0)
      expect(ctx.storage.setItem).toHaveBeenCalledWith(
        TAURI_ZOOM_STORAGE_KEY,
        '1',
      )
      ctx.setZoom.mockClear()
      ctx.storage.setItem.mockClear()
      ctx.emitMenu('zoom-reset')
      expect(ctx.setZoom).not.toHaveBeenCalled()
      expect(ctx.storage.setItem).not.toHaveBeenCalled()

      // 未知アクションは無視
      ctx.emitMenu('about')
      expect(ctx.setZoom).not.toHaveBeenCalled()
    } finally {
      ctx.dispose()
    }
  })

  it('keydown 補完対象キーで preventDefault() を呼び、拡大・縮小・リセットを適用する', () => {
    const ctx = setup()
    try {
      ctx.setZoom.mockClear()

      const addEvent = ctx.eventTarget.dispatchKeyDown({
        metaKey: true,
        code: 'NumpadAdd',
        key: '+',
      })
      expect(addEvent.preventDefault).toHaveBeenCalledTimes(1)
      expect(ctx.setZoom).toHaveBeenLastCalledWith(1.1)

      const subEvent = ctx.eventTarget.dispatchKeyDown({
        ctrlKey: true,
        code: 'NumpadSubtract',
        key: '-',
      })
      expect(subEvent.preventDefault).toHaveBeenCalledTimes(1)
      expect(ctx.setZoom).toHaveBeenLastCalledWith(1.0)

      // 対象外キー（OS メニュー担当）は preventDefault しない
      const equalEvent = ctx.eventTarget.dispatchKeyDown({
        metaKey: true,
        code: 'Equal',
        key: '=',
      })
      expect(equalEvent.preventDefault).not.toHaveBeenCalled()

      // 変化のない reset でも一致キーなので preventDefault は実行される
      const resetEvent = ctx.eventTarget.dispatchKeyDown({
        metaKey: true,
        code: 'Numpad0',
        key: '0',
      })
      expect(resetEvent.preventDefault).toHaveBeenCalledTimes(1)
    } finally {
      ctx.dispose()
    }
  })

  it('window_set_zoom IPC 失敗時は未処理 Promise rejection にせず安全に継続する', async () => {
    const ctx = setup(undefined, async () => {
      throw new Error('ipc failed')
    })
    try {
      ctx.emitMenu('zoom-in')
      await flushAsync()
      expect(ctx.setZoom).toHaveBeenCalledTimes(2)
      expect(ctx.storage.setItem).toHaveBeenCalledWith(
        TAURI_ZOOM_STORAGE_KEY,
        '1.1',
      )
    } finally {
      ctx.dispose()
    }
  })

  it('dispose 時に keydown リスナーとメニュー購読を解除する', () => {
    const ctx = setup()
    expect(ctx.eventTarget.addEventListener).toHaveBeenCalledWith(
      'keydown',
      expect.any(Function),
    )

    ctx.dispose()
    expect(ctx.eventTarget.removeEventListener).toHaveBeenCalledWith(
      'keydown',
      expect.any(Function),
    )
    expect(ctx.unlisten).toHaveBeenCalledTimes(1)
  })
})
