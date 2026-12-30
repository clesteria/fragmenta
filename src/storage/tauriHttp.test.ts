import { describe, expect, it, vi } from 'vitest'
import { uint8ArrayToBase64 } from './runtime'
import {
  createTauriFetch,
  type TauriHttpInvoker,
  type TauriHttpResponse,
} from './tauriHttp'

describe('storage/tauriHttp', () => {
  it('テキスト・ヘッダ・メソッドを http_request へ渡しレスポンスヘッダと本文を復元する', async () => {
    const invoker = vi.fn(async () => {
      const payload: TauriHttpResponse = {
        status: 200,
        statusText: 'OK',
        headers: [
          ['content-type', 'application/json'],
          ['etag', '"abc123"'],
          ['x-gitlab-last-commit-id', 'deadbeef'],
        ],
        bodyBase64: uint8ArrayToBase64(new TextEncoder().encode('{"ok":true}')),
      }
      return payload
    })

    const fetchFn = createTauriFetch(invoker as unknown as TauriHttpInvoker)
    const res = await fetchFn('https://gitlab.example.com/api/v4/test', {
      method: 'post',
      headers: {
        Authorization: 'Bearer tok',
        'Content-Type': 'application/json',
      },
      body: '{"hello":"world"}',
    })

    expect(invoker).toHaveBeenCalledTimes(1)
    expect(invoker).toHaveBeenCalledWith('http_request', {
      method: 'POST',
      url: 'https://gitlab.example.com/api/v4/test',
      headers: [
        ['authorization', 'Bearer tok'],
        ['content-type', 'application/json'],
      ],
      bodyBase64: uint8ArrayToBase64(
        new TextEncoder().encode('{"hello":"world"}'),
      ),
    })

    expect(res.status).toBe(200)
    expect(res.headers.get('ETag')).toBe('"abc123"')
    expect(res.headers.get('X-Gitlab-Last-Commit-Id')).toBe('deadbeef')
    expect(await res.json()).toEqual({ ok: true })
  })

  it('バイナリボディ（Uint8Array）をそのまま往復できる', async () => {
    const raw = new Uint8Array([0, 1, 2, 127, 128, 255])
    const invoker = vi.fn(
      async (_cmd: string, args?: Record<string, unknown>) => {
        const payload: TauriHttpResponse = {
          status: 200,
          statusText: 'OK',
          headers: [['content-type', 'application/octet-stream']],
          bodyBase64: String(args?.bodyBase64 ?? ''),
        }
        return payload
      },
    )

    const fetchFn = createTauriFetch(invoker as unknown as TauriHttpInvoker)
    const res = await fetchFn('https://s3.example.com/bucket/img.bin', {
      method: 'PUT',
      body: raw,
    })

    const out = new Uint8Array(await res.arrayBuffer())
    expect(Array.from(out)).toEqual(Array.from(raw))
  })

  it('204 / 304 の null body ステータスで Response(null) を返す', async () => {
    for (const status of [204, 304]) {
      const invoker = vi.fn(async () => {
        const payload: TauriHttpResponse = {
          status,
          statusText: '',
          headers: [['etag', '"keep"']],
          bodyBase64: '',
        }
        return payload
      })

      const fetchFn = createTauriFetch(invoker as unknown as TauriHttpInvoker)
      const res = await fetchFn('https://example.com/item')

      expect(res.status).toBe(status)
      expect(res.body).toBeNull()
      expect(res.headers.get('ETag')).toBe('"keep"')
    }
  })

  it('AbortSignal が事前または実行中に中断された場合 AbortError で reject する', async () => {
    const invoker = vi.fn(() => new Promise<TauriHttpResponse>(() => undefined))
    const fetchFn = createTauriFetch(invoker as unknown as TauriHttpInvoker)

    const aborted = new AbortController()
    aborted.abort()
    await expect(
      fetchFn('https://example.com', { signal: aborted.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' })
    expect(invoker).not.toHaveBeenCalled()

    const inFlight = new AbortController()
    const promise = fetchFn('https://example.com', { signal: inFlight.signal })
    inFlight.abort()
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' })
    expect(invoker).toHaveBeenCalledTimes(1)
  })

  it('invoke が失敗した場合は TypeError にラップする', async () => {
    const invoker = vi.fn(async () => {
      throw 'HTTP request failed: connection refused'
    })
    const fetchFn = createTauriFetch(invoker)

    await expect(fetchFn('https://example.com')).rejects.toThrow(TypeError)
    await expect(fetchFn('https://example.com')).rejects.toThrow(
      'connection refused',
    )
  })
})
