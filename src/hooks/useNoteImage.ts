import { createEffect, createSignal, type Accessor } from 'solid-js'

export interface UseNoteImageResult {
  imageUrl: Accessor<string | null>
  isLoading: Accessor<boolean>
  hasError: Accessor<boolean>
  retry: () => void
  onImageError: () => void
}

/** 参照カウントが 0 になってから ObjectURL を解放するまでの遅延時間（ms） */
export const IMAGE_OBJECT_URL_REVOKE_DELAY_MS = 1000

interface NoteImageCacheEntry {
  objectUrl: string | null
  refCount: number
  pending: Promise<string | null> | null
  revokeTimer: ReturnType<typeof setTimeout> | null
}

const noteImageCache = new Map<string, NoteImageCacheEntry>()

function clearRevokeTimer(entry: NoteImageCacheEntry): void {
  if (entry.revokeTimer !== null) {
    clearTimeout(entry.revokeTimer)
    entry.revokeTimer = null
  }
}

function revokeEntryObjectUrl(entry: NoteImageCacheEntry): void {
  if (entry.objectUrl) {
    URL.revokeObjectURL(entry.objectUrl)
    entry.objectUrl = null
  }
}

function scheduleEntryRevoke(id: string, entry: NoteImageCacheEntry): void {
  clearRevokeTimer(entry)
  entry.revokeTimer = setTimeout(() => {
    entry.revokeTimer = null
    if (noteImageCache.get(id) !== entry || entry.refCount > 0) return
    noteImageCache.delete(id)
    revokeEntryObjectUrl(entry)
  }, IMAGE_OBJECT_URL_REVOKE_DELAY_MS)
}

function acquireNoteImageEntry(id: string): NoteImageCacheEntry {
  const existing = noteImageCache.get(id)
  if (existing) {
    clearRevokeTimer(existing)
    existing.refCount += 1
    return existing
  }
  const created: NoteImageCacheEntry = {
    objectUrl: null,
    refCount: 1,
    pending: null,
    revokeTimer: null,
  }
  noteImageCache.set(id, created)
  return created
}

function releaseNoteImageEntry(id: string, entry: NoteImageCacheEntry): void {
  if (noteImageCache.get(id) !== entry) return
  entry.refCount = Math.max(0, entry.refCount - 1)
  if (entry.refCount === 0) {
    scheduleEntryRevoke(id, entry)
  }
}

function loadNoteImageUrl(
  id: string,
  entry: NoteImageCacheEntry,
  loadBlob: (id: string) => Promise<Blob | null>,
): Promise<string | null> {
  if (entry.objectUrl !== null) {
    return Promise.resolve(entry.objectUrl)
  }
  if (entry.pending !== null) {
    return entry.pending
  }

  const request = loadBlob(id)
    .then((blob) => {
      entry.pending = null
      if (noteImageCache.get(id) !== entry) {
        return null
      }
      if (!blob) {
        if (entry.objectUrl === null) {
          clearRevokeTimer(entry)
          noteImageCache.delete(id)
        }
        return null
      }
      const createdUrl = URL.createObjectURL(blob)
      entry.objectUrl = createdUrl
      return createdUrl
    })
    .catch(() => {
      entry.pending = null
      if (noteImageCache.get(id) === entry && entry.objectUrl === null) {
        clearRevokeTimer(entry)
        noteImageCache.delete(id)
      }
      return null
    })

  entry.pending = request
  return request
}

/**
 * 指定された imageId のキャッシュエントリを破棄し、遅延タイマー解除と ObjectURL 解放を行う。
 */
function invalidateNoteImageCache(id: string): void {
  const entry = noteImageCache.get(id)
  if (!entry) return
  noteImageCache.delete(id)
  clearRevokeTimer(entry)
  revokeEntryObjectUrl(entry)
}

/**
 * 画像 ObjectURL キャッシュを全件破棄し、遅延タイマー解除と ObjectURL 解放を行う。
 * ワークスペース（リポジトリ）切替時に呼び出す。
 */
export function clearNoteImageCache(): void {
  for (const entry of noteImageCache.values()) {
    clearRevokeTimer(entry)
    revokeEntryObjectUrl(entry)
  }
  noteImageCache.clear()
}

/**
 * imageId に対応する画像 Blob をリポジトリ経由で取得し、共有キャッシュ済みの ObjectURL と
 * 読み込み状態・再試行ハンドラを返す。
 * 参照カウントが 0 になってから一定時間後に ObjectURL を遅延解放する。
 */
export function useNoteImage(
  imageId: Accessor<string | null | undefined>,
  loadBlob: (id: string) => Promise<Blob | null>,
): UseNoteImageResult {
  const [objectUrl, setObjectUrl] = createSignal<string | null>(null)
  const [isLoading, setIsLoading] = createSignal(false)
  const [hasError, setHasError] = createSignal(false)
  const [reloadNonce, setReloadNonce] = createSignal(0)

  const retry = () => {
    const id = imageId()
    if (id) {
      invalidateNoteImageCache(id)
    }
    setHasError(false)
    setReloadNonce((prev) => prev + 1)
  }

  const onImageError = () => {
    const id = imageId()
    if (id) {
      invalidateNoteImageCache(id)
    }
    setHasError(true)
  }

  createEffect(
    () => ({ id: imageId(), nonce: reloadNonce() }),
    ({ id }) => {
      if (!id) {
        setObjectUrl(null)
        setIsLoading(false)
        setHasError(false)
        return
      }

      const entry = acquireNoteImageEntry(id)
      let cancelled = false

      if (entry.objectUrl !== null) {
        setObjectUrl(entry.objectUrl)
        setIsLoading(false)
        setHasError(false)
      } else {
        setObjectUrl(null)
        setIsLoading(true)
        setHasError(false)

        void loadNoteImageUrl(id, entry, loadBlob).then((url) => {
          if (cancelled) return
          if (!url) {
            setObjectUrl(null)
            setIsLoading(false)
            setHasError(true)
            return
          }
          setObjectUrl(url)
          setIsLoading(false)
          setHasError(false)
        })
      }

      return () => {
        cancelled = true
        releaseNoteImageEntry(id, entry)
      }
    },
  )

  return {
    imageUrl: objectUrl,
    isLoading,
    hasError,
    retry,
    onImageError,
  }
}
