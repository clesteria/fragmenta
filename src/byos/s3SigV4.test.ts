import { describe, expect, it } from 'vitest'
import { sha256Hex, signS3Request } from './s3SigV4'

describe('s3SigV4', () => {
  it('空ボディの SHA-256 ハッシュが AWS SigV4 既定値と一致する', async () => {
    expect(await sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
  })

  it('固定時刻・固定入力に対して決定的な AWS4-HMAC-SHA256 署名ヘッダを生成する', async () => {
    const signed = await signS3Request({
      method: 'GET',
      url: new URL(
        'https://s3.ap-northeast-1.amazonaws.com/my-bucket/fragmenta/data/ws-guide.json?list-type=2',
      ),
      headers: {
        'If-None-Match': '"abc123"',
      },
      region: 'ap-northeast-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      now: new Date('2026-11-25T00:00:00.000Z'),
    })

    expect(signed['x-amz-date']).toBe('20261125T000000Z')
    expect(signed['x-amz-content-sha256']).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    )
    expect(signed.Authorization).toMatch(
      /^AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE\/20261125\/ap-northeast-1\/s3\/aws4_request, SignedHeaders=host;if-none-match;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
    )

    // 同一入力なら常に同じ署名になること
    const signedAgain = await signS3Request({
      method: 'GET',
      url: new URL(
        'https://s3.ap-northeast-1.amazonaws.com/my-bucket/fragmenta/data/ws-guide.json?list-type=2',
      ),
      headers: {
        'If-None-Match': '"abc123"',
      },
      region: 'ap-northeast-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      now: new Date('2026-11-25T00:00:00.000Z'),
    })
    expect(signedAgain.Authorization).toBe(signed.Authorization)
  })

  it('sha256Hex が string / Uint8Array / ArrayBuffer のすべてで同一ハッシュを返す', async () => {
    const text = 'fragmenta-sigv4'
    const bytes = new TextEncoder().encode(text)
    const buffer = bytes.buffer.slice(0)

    const hStr = await sha256Hex(text)
    const hBytes = await sha256Hex(bytes)
    const hBuf = await sha256Hex(buffer)

    expect(hBytes).toBe(hStr)
    expect(hBuf).toBe(hStr)
  })

  it('クエリパラメータ有無・重複キーの値ソート・RFC3986 エンコード境界を正しく署名に含める', async () => {
    const now = new Date('2026-11-25T00:00:00.000Z')
    const baseOpts = {
      method: 'get',
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      now,
    }

    // クエリなし・headers 省略・now 省略相当（空 body）
    const noQuery = await signS3Request({
      ...baseOpts,
      url: new URL("https://example.s3.amazonaws.com/path/a!b'c(d)e*f"),
    })
    expect(noQuery.Authorization).toContain(
      'SignedHeaders=host;x-amz-content-sha256;x-amz-date',
    )

    // クエリ順序を入れ替えても正規化後に同一署名になること（重複キー・値同値含む）
    const q1 = await signS3Request({
      ...baseOpts,
      url: new URL(
        'https://example.s3.amazonaws.com/obj?z=1&a=b&a=a&a=a&special=!(test)*',
      ),
    })
    const q2 = await signS3Request({
      ...baseOpts,
      url: new URL(
        'https://example.s3.amazonaws.com/obj?a=a&special=!(test)*&z=1&a=b&a=a',
      ),
    })
    expect(q1.Authorization).toBe(q2.Authorization)
  })

  it('host / authorization ヘッダを除外し、その他のヘッダ名を小文字化・値 trim して署名する', async () => {
    const now = new Date('2026-11-25T00:00:00.000Z')
    const body = new TextEncoder().encode('hello')

    const withIgnored = await signS3Request({
      method: 'PUT',
      url: new URL('https://example.s3.amazonaws.com/obj'),
      headers: {
        Host: 'evil.example.com',
        Authorization: 'Bearer ignored',
        'X-Amz-Meta-Note': '  value  ',
        'Content-Type': 'application/octet-stream',
      },
      body,
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      now,
    })

    const clean = await signS3Request({
      method: 'PUT',
      url: new URL('https://example.s3.amazonaws.com/obj'),
      headers: {
        'content-type': 'application/octet-stream',
        'x-amz-meta-note': 'value',
      },
      body: body.buffer.slice(0),
      region: 'us-east-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
      now,
    })

    expect(withIgnored.Authorization).toBe(clean.Authorization)
    expect(withIgnored['x-amz-meta-note']).toBe('value')
    expect(withIgnored.host).toBeUndefined()
    expect(withIgnored.authorization).toBeUndefined()
  })

  it('now 省略時も現在時刻で x-amz-date と Authorization を生成する', async () => {
    const signed = await signS3Request({
      method: 'GET',
      url: new URL('https://example.s3.amazonaws.com/'),
      region: 'ap-northeast-1',
      accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
      secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
    })
    expect(signed['x-amz-date']).toMatch(/^\d{8}T\d{6}Z$/)
    expect(signed.Authorization).toMatch(/^AWS4-HMAC-SHA256 /)
  })
})
