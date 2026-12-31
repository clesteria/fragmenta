import { afterEach, describe, expect, it, vi } from 'vitest'
import { listenTauriEvent, type TauriInternals } from './runtime'

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

describe('listenTauriEvent', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('イベントを受信し、解除関数で unlisten と unregisterCallback を実行する', async () => {
    const callbacks = new Map<number, (response: unknown) => void>()
    const invoke = vi.fn(async (cmd: string) => {
      if (cmd === 'plugin:event|listen') return 42
      return undefined
    })
    const unregisterCallback = vi.fn((id: number) => {
      callbacks.delete(id)
    })

    vi.stubGlobal('window', {
      __TAURI_INTERNALS__: {
        invoke: invoke as TauriInternals['invoke'],
        transformCallback: ((cb: ((response: unknown) => void) | undefined) => {
          const id = 7
          if (cb) callbacks.set(id, cb)
          return id
        }) as TauriInternals['transformCallback'],
        unregisterCallback,
      } satisfies TauriInternals,
    })

    const received: string[] = []
    const unlisten = listenTauriEvent<string>(
      'fragmenta://menu-action',
      (payload) => received.push(payload),
    )

    await flushMicrotasks()
    expect(invoke).toHaveBeenCalledWith('plugin:event|listen', {
      event: 'fragmenta://menu-action',
      target: { kind: 'Any' },
      handler: 7,
    })

    callbacks.get(7)?.({
      event: 'fragmenta://menu-action',
      id: 42,
      payload: 'about',
    })
    expect(received).toEqual(['about'])

    unlisten()
    // 2 回目の解除は no-op
    unlisten()
    await flushMicrotasks()

    expect(invoke).toHaveBeenCalledWith('plugin:event|unlisten', {
      event: 'fragmenta://menu-action',
      eventId: 42,
    })
    expect(invoke).toHaveBeenCalledTimes(2)
    expect(unregisterCallback).toHaveBeenCalledWith(7)
    expect(unregisterCallback).toHaveBeenCalledTimes(1)
  })

  it('非同期登録の完了前に解除された場合、完了後に自動で unlisten と unregisterCallback を実行する', async () => {
    const deferredListen = createDeferred<number>()
    const invoke = vi.fn((cmd: string) => {
      if (cmd === 'plugin:event|listen') return deferredListen.promise
      return Promise.resolve(undefined)
    })
    const unregisterCallback = vi.fn()
    let registeredCb: ((response: unknown) => void) | undefined

    vi.stubGlobal('window', {
      __TAURI_INTERNALS__: {
        invoke: invoke as TauriInternals['invoke'],
        transformCallback: ((cb: ((response: unknown) => void) | undefined) => {
          registeredCb = cb
          return 9
        }) as TauriInternals['transformCallback'],
        unregisterCallback,
      } satisfies TauriInternals,
    })

    const received: string[] = []
    const unlisten = listenTauriEvent<string>(
      'fragmenta://menu-action',
      (payload) => received.push(payload),
    )

    unlisten()
    // 解除後にコールバックが発火しても無視される
    registeredCb?.({
      event: 'fragmenta://menu-action',
      id: 99,
      payload: 'export',
    })
    expect(received).toEqual([])

    deferredListen.resolve(99)
    await flushMicrotasks()

    expect(invoke).toHaveBeenCalledWith('plugin:event|unlisten', {
      event: 'fragmenta://menu-action',
      eventId: 99,
    })
    expect(unregisterCallback).toHaveBeenCalledWith(9)
  })

  it('plugin:event|listen が reject した場合、unhandled rejection を出さず unregisterCallback で解放する', async () => {
    const deferredListen = createDeferred<number>()
    const invoke = vi.fn(() => deferredListen.promise)
    const unregisterCallback = vi.fn()

    vi.stubGlobal('window', {
      __TAURI_INTERNALS__: {
        invoke: invoke as TauriInternals['invoke'],
        transformCallback: () => 11,
        unregisterCallback,
      } satisfies TauriInternals,
    })

    const unlisten = listenTauriEvent<string>(
      'fragmenta://menu-action',
      vi.fn(),
    )

    deferredListen.reject(new Error('listen failed'))
    await flushMicrotasks()

    expect(unregisterCallback).toHaveBeenCalledWith(11)
    expect(() => unlisten()).not.toThrow()
  })

  it('__TAURI_INTERNALS__ が未定義または部分モックの場合は例外を投げず no-op を返す', () => {
    vi.stubGlobal('window', {})
    const unlistenMissing = listenTauriEvent('fragmenta://menu-action', vi.fn())
    expect(() => unlistenMissing()).not.toThrow()

    vi.stubGlobal('window', {
      __TAURI_INTERNALS__: {
        invoke: vi.fn(),
      } satisfies TauriInternals,
    })
    const unlistenPartial = listenTauriEvent('fragmenta://menu-action', vi.fn())
    expect(() => unlistenPartial()).not.toThrow()
  })
})
