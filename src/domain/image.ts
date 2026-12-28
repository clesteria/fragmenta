import type { LocalizedText } from './i18n'
import { createLocalizedError } from './localizedError'

/** 添付を許可する画像 MIME タイプ（SVG は XSS 防止のため除外） */
export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
])

const MAX_IMAGE_DIMENSION = 1200
const WEBP_QUALITY = 0.8

/**
 * 添付ファイルの形式を検証する（SVG や非画像形式を拒否）。
 * ファイルサイズの上限は設けない。
 */
export function validateImageFile(file: { type: string; name?: string }): void {
  const mime = file.type.trim().toLowerCase()
  const lowerName = (file.name ?? '').trim().toLowerCase()

  if (mime === 'image/svg+xml' || lowerName.endsWith('.svg')) {
    throw createLocalizedError({
      en: 'SVG images cannot be attached for security reasons',
      ja: 'SVG 形式の画像はセキュリティ上の理由により添付できません',
    })
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    throw createLocalizedError({
      en: 'Unsupported image format (only JPEG / PNG / WebP / GIF can be attached)',
      ja: '対応していない画像形式です（JPEG / PNG / WebP / GIF のみ添付できます）',
    })
  }
}

function resolveContextPrefix(context?: string | LocalizedText): LocalizedText {
  if (!context) return { en: '', ja: '' }
  if (typeof context === 'string') {
    return { en: `${context}: `, ja: `${context}: ` }
  }
  return { en: `${context.en}: `, ja: `${context.ja}: ` }
}

/**
 * 画像 ID の形式を検証する（パストラバーサルや想定外キー参照を Fail-Close で拒否）。
 */
export function validateSafeImageId(
  imageId: string,
  context?: string | LocalizedText,
): string {
  const prefix = resolveContextPrefix(context)
  const trimmed = imageId.trim()
  if (
    !trimmed ||
    trimmed !== imageId ||
    trimmed.startsWith('.') ||
    trimmed.includes('..') ||
    !/^[a-zA-Z0-9._-]+$/.test(trimmed)
  ) {
    throw createLocalizedError({
      en: `${prefix.en}Invalid image ID format "${imageId}"`,
      ja: `${prefix.ja}画像 ID「${imageId}」の形式が不正です`,
    })
  }
  return trimmed
}

/**
 * ワークスペースごとのリモート画像ファイルパスを生成する。
 */
export function buildImageFilePath(
  workspaceId: string,
  imageId: string,
): string {
  const safeImageId = validateSafeImageId(imageId)
  return `${workspaceId}/images/${safeImageId}.webp`
}

/**
 * 長辺が maxDimension を超える場合にアスペクト比を維持した縮小サイズを計算する。
 * 元画像が小さい場合は拡大しない。
 */
export function calculateResizedDimensions(
  width: number,
  height: number,
  maxDimension = MAX_IMAGE_DIMENSION,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    throw createLocalizedError({
      en: 'Invalid image dimensions',
      ja: '画像サイズが不正です',
    })
  }
  const longest = Math.max(width, height)
  if (longest <= maxDimension) {
    return { width, height }
  }
  const scale = maxDimension / longest
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  }
}

/**
 * 画像をブラウザの Canvas に描画し、長辺最大 1200px にリサイズした WebP Blob へ変換する。
 * Exif メタデータ除去および偽装ファイルの無害化を兼ねる。
 */
export async function processImageToWebp(
  file: File | Blob,
  options?: { maxDimension?: number; quality?: number },
): Promise<Blob> {
  const fileName = 'name' in file ? file.name : undefined
  validateImageFile({ type: file.type, name: fileName })

  const maxDimension = options?.maxDimension ?? MAX_IMAGE_DIMENSION
  const quality = options?.quality ?? WEBP_QUALITY

  let source: ImageBitmap | HTMLImageElement
  let srcWidth: number
  let srcHeight: number
  let cleanup: (() => void) | undefined

  try {
    if (typeof createImageBitmap === 'function') {
      const bitmap = await createImageBitmap(file)
      source = bitmap
      srcWidth = bitmap.width
      srcHeight = bitmap.height
      cleanup = () => bitmap.close()
    } else {
      const objectUrl = URL.createObjectURL(file)
      cleanup = () => URL.revokeObjectURL(objectUrl)
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image()
        el.onload = () => resolve(el)
        el.onerror = () =>
          reject(
            createLocalizedError({
              en: 'Failed to decode image',
              ja: '画像のデコードに失敗しました',
            }),
          )
        el.src = objectUrl
      })
      source = img
      srcWidth = img.naturalWidth
      srcHeight = img.naturalHeight
    }
  } catch {
    throw createLocalizedError({
      en: 'Failed to read image file (corrupted or unsupported format)',
      ja: '画像ファイルの読み込みに失敗しました（破損または非対応形式です）',
    })
  }

  try {
    const target = calculateResizedDimensions(srcWidth, srcHeight, maxDimension)
    const canvas = document.createElement('canvas')
    canvas.width = target.width
    canvas.height = target.height

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw createLocalizedError({
        en: 'Failed to obtain image rendering context',
        ja: '画像の描画コンテキストを取得できませんでした',
      })
    }
    ctx.drawImage(source, 0, 0, target.width, target.height)

    const webpBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/webp', quality)
    })

    if (!webpBlob) {
      throw createLocalizedError({
        en: 'Failed to convert image to WebP',
        ja: 'WebP への変換に失敗しました',
      })
    }

    return webpBlob
  } finally {
    cleanup?.()
  }
}

/**
 * Blob を Base64 文字列（data URL プレフィックスなし）へ変換する。
 */
export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}
