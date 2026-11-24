const textEncoder = new TextEncoder()

function toHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  let hex = ''
  for (let i = 0; i < bytes.length; i += 1) {
    hex += bytes[i].toString(16).padStart(2, '0')
  }
  return hex
}

function encodeRfc3986(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  )
}

function formatAmzDate(date: Date): { amzDate: string; dateStamp: string } {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '')
  return {
    amzDate: iso,
    dateStamp: iso.slice(0, 8),
  }
}

export async function sha256Hex(
  data: Uint8Array | ArrayBuffer | string,
): Promise<string> {
  const bytes =
    typeof data === 'string'
      ? textEncoder.encode(data)
      : data instanceof Uint8Array
        ? data
        : new Uint8Array(data)
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const digest = await crypto.subtle.digest('SHA-256', copy.buffer)
  return toHex(digest)
}

async function hmacSha256(
  key: Uint8Array | ArrayBuffer | string,
  data: string,
): Promise<ArrayBuffer> {
  const keyBytes =
    typeof key === 'string'
      ? textEncoder.encode(key)
      : key instanceof Uint8Array
        ? key
        : new Uint8Array(key)
  const copy = new Uint8Array(keyBytes.byteLength)
  copy.set(keyBytes)
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    copy.buffer,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  return crypto.subtle.sign('HMAC', cryptoKey, textEncoder.encode(data))
}

async function deriveSigningKey(
  secretAccessKey: string,
  dateStamp: string,
  region: string,
  service = 's3',
): Promise<ArrayBuffer> {
  const kDate = await hmacSha256(`AWS4${secretAccessKey}`, dateStamp)
  const kRegion = await hmacSha256(kDate, region)
  const kService = await hmacSha256(kRegion, service)
  return hmacSha256(kService, 'aws4_request')
}

export interface SignS3RequestOptions {
  method: string
  url: URL
  headers?: Record<string, string>
  body?: Uint8Array | ArrayBuffer | string
  region: string
  accessKeyId: string
  secretAccessKey: string
  now?: Date
}

/**
 * Web Crypto API を用いて AWS Signature Version 4 (SigV4) の署名ヘッダを生成する。
 * `fetch` にそのまま渡せるヘッダマップを返す（Forbidden header の `host` は署名計算のみに使用）。
 */
export async function signS3Request(
  options: SignS3RequestOptions,
): Promise<Record<string, string>> {
  const method = options.method.toUpperCase()
  const { amzDate, dateStamp } = formatAmzDate(options.now ?? new Date())
  const payloadHash = await sha256Hex(options.body ?? '')

  const requestHeaders: Record<string, string> = {}
  if (options.headers) {
    for (const [k, v] of Object.entries(options.headers)) {
      const lower = k.toLowerCase()
      if (lower === 'host' || lower === 'authorization') continue
      requestHeaders[lower] = v.trim()
    }
  }
  requestHeaders['x-amz-date'] = amzDate
  requestHeaders['x-amz-content-sha256'] = payloadHash

  const signingHeaders: Array<[string, string]> = (
    [['host', options.url.host], ...Object.entries(requestHeaders)] as Array<
      [string, string]
    >
  ).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))

  const canonicalHeaders = signingHeaders
    .map(([k, v]) => `${k}:${v}\n`)
    .join('')
  const signedHeaders = signingHeaders.map(([k]) => k).join(';')

  const canonicalUri = options.url.pathname
    .split('/')
    .map((seg) => encodeRfc3986(decodeURIComponent(seg)))
    .join('/')

  const canonicalQuery = [...options.url.searchParams.entries()]
    .sort(([aKey, aVal], [bKey, bVal]) =>
      aKey === bKey
        ? aVal < bVal
          ? -1
          : aVal > bVal
            ? 1
            : 0
        : aKey < bKey
          ? -1
          : 1,
    )
    .map(([k, v]) => `${encodeRfc3986(k)}=${encodeRfc3986(v)}`)
    .join('&')

  const canonicalRequest = [
    method,
    canonicalUri || '/',
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n')

  const scope = `${dateStamp}/${options.region}/s3/aws4_request`
  const canonicalRequestHash = await sha256Hex(canonicalRequest)
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    scope,
    canonicalRequestHash,
  ].join('\n')

  const signingKey = await deriveSigningKey(
    options.secretAccessKey,
    dateStamp,
    options.region,
    's3',
  )
  const signature = toHex(await hmacSha256(signingKey, stringToSign))

  return {
    ...requestHeaders,
    Authorization: `AWS4-HMAC-SHA256 Credential=${options.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  }
}
