import { base64ToUint8Array, invokeTauri, uint8ArrayToBase64 } from './runtime'

export interface TauriHttpResponse {
  status: number
  statusText: string
  headers: [string, string][]
  bodyBase64: string
}

export interface TauriHttpInvoker {
  <T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>
}

const NULL_BODY_STATUSES = new Set([101, 204, 205, 304])

function createAbortError(): DOMException {
  return new DOMException('The operation was aborted.', 'AbortError')
}

async function encodeRequestBody(
  body: BodyInit | null | undefined,
): Promise<string | null> {
  if (body == null) return null
  if (typeof body === 'string') {
    return uint8ArrayToBase64(new TextEncoder().encode(body))
  }
  if (body instanceof Uint8Array) {
    return uint8ArrayToBase64(body)
  }
  if (body instanceof ArrayBuffer) {
    return uint8ArrayToBase64(new Uint8Array(body))
  }
  if (ArrayBuffer.isView(body)) {
    return uint8ArrayToBase64(
      new Uint8Array(body.buffer, body.byteOffset, body.byteLength),
    )
  }
  if (body instanceof URLSearchParams) {
    return uint8ArrayToBase64(new TextEncoder().encode(body.toString()))
  }
  if (body instanceof Blob) {
    const buffer = await body.arrayBuffer()
    return uint8ArrayToBase64(new Uint8Array(buffer))
  }
  // その他の BodyInit（FormData / ReadableStream 等）は Request 経由でバイト列化する
  const buffer = await new Request('http://localhost', {
    method: 'POST',
    body,
  }).arrayBuffer()
  return uint8ArrayToBase64(new Uint8Array(buffer))
}

function collectRequestHeaders(
  input: RequestInfo | URL,
  init?: RequestInit,
): [string, string][] {
  const headers = new Headers(
    input instanceof Request ? input.headers : undefined,
  )
  if (init?.headers) {
    const overrides = new Headers(init.headers)
    overrides.forEach((value, key) => {
      headers.set(key, value)
    })
  }
  const entries: [string, string][] = []
  headers.forEach((value, key) => {
    entries.push([key, value])
  })
  return entries
}

function resolveRequestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.toString()
  return input.url
}

function resolveRequestMethod(
  input: RequestInfo | URL,
  init?: RequestInit,
): string {
  if (init?.method) return init.method.toUpperCase()
  if (input instanceof Request) return input.method.toUpperCase()
  return 'GET'
}

/**
 * Tauri 独自 Rust コマンド（`http_request`）を `fetch` 互換インタフェースへ変換するアダプタを生成する。
 */
export function createTauriFetch(
  invoke: TauriHttpInvoker = invokeTauri,
): typeof fetch {
  return async (input, init) => {
    const signal =
      init?.signal ?? (input instanceof Request ? input.signal : undefined)
    if (signal?.aborted) {
      throw createAbortError()
    }

    const url = resolveRequestUrl(input)
    const method = resolveRequestMethod(input, init)
    const headers = collectRequestHeaders(input, init)
    const bodyBase64 =
      init?.body !== undefined
        ? await encodeRequestBody(init.body)
        : input instanceof Request && input.body
          ? uint8ArrayToBase64(
              new Uint8Array(await input.clone().arrayBuffer()),
            )
          : null

    let abortListener: (() => void) | null = null
    const invokePromise = invoke<TauriHttpResponse>('http_request', {
      method,
      url,
      headers,
      bodyBase64,
    }).catch((err: unknown) => {
      const message =
        err instanceof Error
          ? err.message
          : typeof err === 'string'
            ? err
            : 'Network request failed'
      throw new TypeError(message, { cause: err })
    })

    let res: TauriHttpResponse
    try {
      if (signal) {
        const abortPromise = new Promise<never>((_, reject) => {
          abortListener = () => reject(createAbortError())
          signal.addEventListener('abort', abortListener, { once: true })
        })
        res = await Promise.race([invokePromise, abortPromise])
      } else {
        res = await invokePromise
      }
    } finally {
      if (signal && abortListener) {
        signal.removeEventListener('abort', abortListener)
      }
    }

    const responseHeaders = new Headers()
    for (const [key, value] of res.headers) {
      responseHeaders.append(key, value)
    }

    if (NULL_BODY_STATUSES.has(res.status)) {
      return new Response(null, {
        status: res.status,
        statusText: res.statusText,
        headers: responseHeaders,
      })
    }

    const bodyBytes = res.bodyBase64
      ? base64ToUint8Array(res.bodyBase64)
      : new Uint8Array(0)
    // ArrayBuffer 参照の型互換を保つため明示的にコピーした ArrayBuffer を渡す
    const arrayBuffer = bodyBytes.buffer.slice(
      bodyBytes.byteOffset,
      bodyBytes.byteOffset + bodyBytes.byteLength,
    ) as ArrayBuffer
    return new Response(arrayBuffer, {
      status: res.status,
      statusText: res.statusText,
      headers: responseHeaders,
    })
  }
}

export const tauriFetch: typeof fetch = createTauriFetch()
