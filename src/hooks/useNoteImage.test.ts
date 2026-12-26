import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  clearNoteImageCache,
  IMAGE_OBJECT_URL_REVOKE_DELAY_MS,
  useNoteImage,
} from './useNoteImage'

const flushMicrotasks = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}

describe('useNoteImage', () => {
  let createObjectURLSpy: ReturnType<typeof vi.fn<(obj: Blob) => string>>
  let revokeObjectURLSpy: ReturnType<typeof vi.fn<(url: string) => void>>
  let urlCounter = 0

  beforeEach(() => {
    vi.useFakeTimers()
    urlCounter = 0
    createObjectURLSpy = vi.fn((_obj: Blob) => `blob:test-${++urlCounter}`)
    revokeObjectURLSpy = vi.fn((_url: string) => undefined)
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURLSpy,
    })
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURLSpy,
    })
  })

  afterEach(() => {
    clearNoteImageCache()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('キャッシュヒット時は objectUrl を null に戻さず即座に既存 URL を返し、参照カウントで保持する', async () => {
    const loadBlob = vi.fn(async () => new Blob(['img'], { type: 'image/png' }))
    const observedUrls: Array<string | null> = []

    const first = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-1')
      const result = useNoteImage(id, loadBlob)
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(first.result.imageUrl()).toBe('blob:test-1')
    expect(first.result.isLoading()).toBe(false)
    expect(first.result.hasError()).toBe(false)
    expect(loadBlob).toHaveBeenCalledTimes(1)
    expect(createObjectURLSpy).toHaveBeenCalledTimes(1)

    const second = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-1')
      const result = useNoteImage(id, loadBlob)
      observedUrls.push(result.imageUrl())
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(second.result.imageUrl()).toBe('blob:test-1')
    expect(second.result.isLoading()).toBe(false)
    expect(loadBlob).toHaveBeenCalledTimes(1)
    expect(createObjectURLSpy).toHaveBeenCalledTimes(1)

    // 1 つ目を破棄しても 2 つ目が参照中なので解放されない
    first.dispose()
    vi.advanceTimersByTime(IMAGE_OBJECT_URL_REVOKE_DELAY_MS + 100)
    expect(revokeObjectURLSpy).not.toHaveBeenCalled()

    // 2 つ目も破棄して遅延時間経過後に解放される
    second.dispose()
    vi.advanceTimersByTime(IMAGE_OBJECT_URL_REVOKE_DELAY_MS - 1)
    expect(revokeObjectURLSpy).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:test-1')
  })

  it('遅延解放タイマー中に再参照された場合はタイマーをキャンセルし、即時再利用する', async () => {
    const loadBlob = vi.fn(async () => new Blob(['img'], { type: 'image/png' }))

    const first = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-reused')
      const result = useNoteImage(id, loadBlob)
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(first.result.imageUrl()).toBe('blob:test-1')

    // アンマウントして遅延解放タイマーを開始
    first.dispose()
    vi.advanceTimersByTime(IMAGE_OBJECT_URL_REVOKE_DELAY_MS - 10)
    expect(revokeObjectURLSpy).not.toHaveBeenCalled()

    // 解放前に再マウントするとタイマーがキャンセルされる
    const second = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-reused')
      const result = useNoteImage(id, loadBlob)
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(second.result.imageUrl()).toBe('blob:test-1')
    expect(second.result.isLoading()).toBe(false)
    expect(loadBlob).toHaveBeenCalledTimes(1)

    // 元のタイマー期限を過ぎても解放されない
    vi.advanceTimersByTime(IMAGE_OBJECT_URL_REVOKE_DELAY_MS * 2)
    expect(revokeObjectURLSpy).not.toHaveBeenCalled()

    second.dispose()
    vi.advanceTimersByTime(IMAGE_OBJECT_URL_REVOKE_DELAY_MS)
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:test-1')
  })

  it('同一 imageId への同時リクエストは進行中 Promise を共有して重複取得を防ぐ', async () => {
    let resolveBlob: ((blob: Blob | null) => void) | null = null
    const loadBlob = vi.fn(
      () =>
        new Promise<Blob | null>((resolve) => {
          resolveBlob = resolve
        }),
    )

    const first = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-concurrent')
      const result = useNoteImage(id, loadBlob)
      return { result, dispose }
    })

    const second = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-concurrent')
      const result = useNoteImage(id, loadBlob)
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(loadBlob).toHaveBeenCalledTimes(1)
    expect(first.result.isLoading()).toBe(true)
    expect(second.result.isLoading()).toBe(true)

    resolveBlob!(new Blob(['shared'], { type: 'image/png' }))
    await flushMicrotasks()

    expect(createObjectURLSpy).toHaveBeenCalledTimes(1)
    expect(first.result.imageUrl()).toBe('blob:test-1')
    expect(second.result.imageUrl()).toBe('blob:test-1')
    expect(first.result.isLoading()).toBe(false)
    expect(second.result.isLoading()).toBe(false)

    first.dispose()
    second.dispose()
  })

  it('onImageError および retry 時は当該キャッシュを破棄して再取得する', async () => {
    const loadBlob = vi.fn(async () => new Blob(['img'], { type: 'image/png' }))

    const scope = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-retry')
      const result = useNoteImage(id, loadBlob)
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(scope.result.imageUrl()).toBe('blob:test-1')
    expect(loadBlob).toHaveBeenCalledTimes(1)

    // 画像読み込みエラー時にキャッシュが破棄され ObjectURL が解放される
    scope.result.onImageError()
    flush()
    expect(scope.result.hasError()).toBe(true)
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:test-1')

    // retry で新規エントリとして再取得される
    scope.result.retry()
    await flushMicrotasks()
    expect(loadBlob).toHaveBeenCalledTimes(2)
    expect(scope.result.hasError()).toBe(false)
    expect(scope.result.imageUrl()).toBe('blob:test-2')

    // retry 単体でもキャッシュが破棄されて再取得される
    scope.result.retry()
    await flushMicrotasks()
    expect(loadBlob).toHaveBeenCalledTimes(3)
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:test-2')
    expect(scope.result.imageUrl()).toBe('blob:test-3')

    scope.dispose()
  })

  it('clearNoteImageCache は全エントリのタイマーと ObjectURL を解放し、進行中リクエストの反映を防ぐ', async () => {
    let resolvePending: ((blob: Blob | null) => void) | null = null
    const cachedLoader = vi.fn(
      async () => new Blob(['cached'], { type: 'image/png' }),
    )
    const pendingLoader = vi.fn(
      () =>
        new Promise<Blob | null>((resolve) => {
          resolvePending = resolve
        }),
    )

    const cached = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-cached')
      const result = useNoteImage(id, cachedLoader)
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(cached.result.imageUrl()).toBe('blob:test-1')
    cached.dispose()

    const pending = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-pending')
      const result = useNoteImage(id, pendingLoader)
      return { result, dispose }
    })

    await flushMicrotasks()
    clearNoteImageCache()

    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:test-1')

    // 進行中だったリクエストが後から完了しても ObjectURL を作らない
    resolvePending!(new Blob(['late'], { type: 'image/png' }))
    await flushMicrotasks()
    expect(createObjectURLSpy).toHaveBeenCalledTimes(1)

    // 遅延タイマーも破棄済みなので二重解放は起きない
    vi.advanceTimersByTime(IMAGE_OBJECT_URL_REVOKE_DELAY_MS * 2)
    expect(revokeObjectURLSpy).toHaveBeenCalledTimes(1)

    pending.dispose()
  })

  it('loadBlob が null を返したエラー状態はキャッシュに残さず、再マウント時に再試行する', async () => {
    const loadBlob = vi
      .fn<() => Promise<Blob | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(new Blob(['ok'], { type: 'image/png' }))

    const first = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-missing')
      const result = useNoteImage(id, loadBlob)
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(first.result.imageUrl()).toBeNull()
    expect(first.result.hasError()).toBe(true)
    first.dispose()

    const second = createRoot((dispose) => {
      const [id] = createSignal<string | null>('img-missing')
      const result = useNoteImage(id, loadBlob)
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(loadBlob).toHaveBeenCalledTimes(2)
    expect(second.result.hasError()).toBe(false)
    expect(second.result.imageUrl()).toBe('blob:test-1')
    second.dispose()
  })

  it('imageId が空の場合は読み込みを行わず状態をクリアする', async () => {
    const loadBlob = vi.fn(async () => new Blob(['img'], { type: 'image/png' }))
    const scope = createRoot((dispose) => {
      const [id] = createSignal<string | null>(null)
      const result = useNoteImage(id, loadBlob)
      return { result, dispose }
    })

    await flushMicrotasks()
    expect(loadBlob).not.toHaveBeenCalled()
    expect(scope.result.imageUrl()).toBeNull()
    expect(scope.result.isLoading()).toBe(false)
    expect(scope.result.hasError()).toBe(false)
    scope.dispose()
  })
})
