import { describe, expect, it } from 'vitest'
import {
  buildImageFilePath,
  calculateResizedDimensions,
  validateImageFile,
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

  it('buildImageFilePath でワークスペース単位の WebP パスを生成する', () => {
    expect(buildImageFilePath('ws-guide', 'img-1')).toBe(
      'images/ws-guide/img-1.webp',
    )
  })
})
