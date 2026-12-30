import {
  selectLruEvictionIds,
  type ImageCacheEntryMeta,
  type ImageCacheEvictionOptions,
  type ImageStore,
} from './imageStore'
import { base64ToUint8Array, invokeTauri, uint8ArrayToBase64 } from './runtime'

/**
 * Tauri デスクトップ版 ImageStore の既定キャッシュ上限。
 * Web 版（IndexedDB 50MB 上限）に影響させず、ローカルディスクでは自動退避を緩和する。
 */
export const DEFAULT_TAURI_IMAGE_CACHE_MAX_BYTES = Number.POSITIVE_INFINITY

interface ImageGetPayload {
  dataBase64: string
  mimeType: string
}

interface ImageMetaEntry {
  id: string
  mimeType: string
  sizeBytes: number
  lastAccessedAt: number
}

function validateImageId(imageId: string): void {
  if (
    !imageId.trim() ||
    imageId.includes('..') ||
    imageId.includes('/') ||
    imageId.includes('\\') ||
    imageId.includes('\0')
  ) {
    throw new Error('Invalid image id')
  }
}

export interface TauriImageInvoker {
  <T = unknown>(cmd: string, args?: Record<string, unknown>): Promise<T>
}

/**
 * Tauri デスクトップ向けのローカル画像ディレクトリベース ImageStore 実装。
 */
export class TauriImageStore implements ImageStore {
  private readonly invoke: TauriImageInvoker

  constructor(invoke: TauriImageInvoker = invokeTauri) {
    this.invoke = invoke
  }

  async get(imageId: string): Promise<Blob | null> {
    validateImageId(imageId)
    const payload = await this.invoke<ImageGetPayload | null>('image_get', {
      imageId,
    })
    if (!payload) return null
    const bytes = base64ToUint8Array(payload.dataBase64)
    return new Blob([bytes.buffer as ArrayBuffer], {
      type: payload.mimeType || 'image/webp',
    })
  }

  async save(imageId: string, blob: Blob): Promise<void> {
    validateImageId(imageId)
    const buffer = await blob.arrayBuffer()
    const dataBase64 = uint8ArrayToBase64(new Uint8Array(buffer))
    const mimeType = blob.type || 'image/webp'
    await this.invoke<void>('image_save', {
      imageId,
      dataBase64,
      mimeType,
    })
  }

  async delete(imageId: string): Promise<void> {
    validateImageId(imageId)
    await this.invoke<void>('image_delete', { imageId })
  }

  async listIds(): Promise<string[]> {
    return this.invoke<string[]>('image_list_ids')
  }

  async evictLru(options: ImageCacheEvictionOptions = {}): Promise<string[]> {
    const {
      maxBytes = DEFAULT_TAURI_IMAGE_CACHE_MAX_BYTES,
      protectedImageIds = new Set<string>(),
    } = options
    if (!Number.isFinite(maxBytes)) {
      return []
    }
    const meta = await this.invoke<ImageMetaEntry[]>('image_get_meta')
    const entries: ImageCacheEntryMeta[] = meta.map((entry) => ({
      id: entry.id,
      sizeBytes: entry.sizeBytes,
      lastAccessedAt: entry.lastAccessedAt,
    }))
    const evictedIds = selectLruEvictionIds(
      entries,
      maxBytes,
      protectedImageIds,
    )
    for (const id of evictedIds) {
      await this.delete(id)
    }
    return evictedIds
  }
}
