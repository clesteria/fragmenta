import { describe, expect, it } from 'vitest'
import {
  blobToBase64,
  buildImageFilePath,
  calculateResizedDimensions,
  validateImageFile,
  validateSafeImageId,
} from './image'

describe('image ドメインロジック', () => {
  it('許可された画像形式のみ受け付け、SVG 等を拒否する', () => {
    expect(() =>
      validateImageFile({ type: 'image/png', name: 'shot.png' }),
    ).not.toThrow()
    expect(() =>
      validateImageFile({ type: 'image/jpeg', name: 'photo.jpg' }),
    ).not.toThrow()
    expect(() =>
      validateImageFile({ type: 'image/webp', name: 'pic.webp' }),
    ).not.toThrow()
    expect(() =>
      validateImageFile({ type: 'image/gif', name: 'anim.gif' }),
    ).not.toThrow()

    expect(() =>
      validateImageFile({ type: 'image/svg+xml', name: 'icon.svg' }),
    ).toThrow(/SVG/)
    expect(() =>
      validateImageFile({ type: 'text/plain', name: 'malicious.svg' }),
    ).toThrow(/SVG/)
    expect(() =>
      validateImageFile({ type: 'application/pdf', name: 'doc.pdf' }),
    ).toThrow(/Unsupported image format/)
  })

  it('長辺最大1200pxでアスペクト比を維持し、小さい画像は拡大しない', () => {
    expect(calculateResizedDimensions(800, 600, 1200)).toEqual({
      width: 800,
      height: 600,
    })
    expect(calculateResizedDimensions(2400, 1200, 1200)).toEqual({
      width: 1200,
      height: 600,
    })
    expect(calculateResizedDimensions(900, 1800, 1200)).toEqual({
      width: 600,
      height: 1200,
    })
  })

  it('buildImageFilePath でワークスペース単位の WebP パスを生成し、不正な imageId を拒否する', () => {
    expect(buildImageFilePath('wsguide', 'img-1')).toBe(
      'wsguide/images/img-1.webp',
    )
    expect(buildImageFilePath('wsguide', 'a_b.c-123')).toBe(
      'wsguide/images/a_b.c-123.webp',
    )
    for (const badId of [
      '',
      ' ',
      ' img-1',
      'img-1 ',
      '.hidden',
      '..',
      'a..b',
      '../escape',
      'dir/file',
      'dir\\file',
      'img\x00id',
      'img id',
    ]) {
      expect(() => validateSafeImageId(badId)).toThrow(
        /Invalid image ID format/,
      )
      expect(() => buildImageFilePath('wsguide', badId)).toThrow(
        /Invalid image ID format/,
      )
    }
  })

  it('blobToBase64 で通常・チャンク境界超過・空 Blob を変換できる', async () => {
    // 空 Blob
    expect(await blobToBase64(new Blob([]))).toBe('')

    // 通常サイズ
    const helloBlob = new Blob(['Hello, Fragmenta!'], { type: 'text/plain' })
    expect(await blobToBase64(helloBlob)).toBe(btoa('Hello, Fragmenta!'))

    // チャンク境界 (0x8000 = 32768) 超過サイズ
    const size = 0x8000 + 257
    const bytes = new Uint8Array(size)
    for (let i = 0; i < size; i += 1) {
      bytes[i] = i % 256
    }
    const base64 = await blobToBase64(new Blob([bytes]))
    // ブラウザ標準 API の atob でデコードし、Node.js 型（Buffer）に依存しない
    const binary = atob(base64)
    const decoded = Uint8Array.from(binary, (ch) => ch.charCodeAt(0))
    expect(decoded.byteLength).toBe(size)
    expect(decoded[0]).toBe(0)
    expect(decoded[0x8000]).toBe(0)
    expect(decoded[size - 1]).toBe((size - 1) % 256)
  })
})
