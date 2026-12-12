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
    throw new Error('SVG images cannot be attached for security reasons')
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    throw new Error(
      'Unsupported image format (only JPEG / PNG / WebP / GIF can be attached)',
    )
  }
}

/**
 * ワークスペースごとのリモート画像ファイルパスを生成する。
 */
export function buildImageFilePath(
  workspaceId: string,
  imageId: string,
): string {
  return `images/${workspaceId}/${imageId}.webp`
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
    throw new Error('Invalid image dimensions')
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
        el.onerror = () => reject(new Error('Failed to decode image'))
        el.src = objectUrl
      })
      source = img
      srcWidth = img.naturalWidth
      srcHeight = img.naturalHeight
    }
  } catch {
    throw new Error(
      'Failed to read image file (corrupted or unsupported format)',
    )
  }

  try {
    const target = calculateResizedDimensions(srcWidth, srcHeight, maxDimension)
    const canvas = document.createElement('canvas')
    canvas.width = target.width
    canvas.height = target.height

    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Failed to obtain image rendering context')
    }
    ctx.drawImage(source, 0, 0, target.width, target.height)

    const webpBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/webp', quality)
    })

    if (!webpBlob) {
      throw new Error('Failed to convert image to WebP')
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
