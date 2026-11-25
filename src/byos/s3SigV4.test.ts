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
})
