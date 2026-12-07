import { createEffect, createSignal, onCleanup, type Accessor } from 'solid-js'

export interface UseNoteImageResult {
  imageUrl: Accessor<string | null>
  isLoading: Accessor<boolean>
  hasError: Accessor<boolean>
  retry: () => void
  onImageError: () => void
}

/**
 * imageId に対応する画像 Blob をリポジトリ経由で取得し、ObjectURL と読み込み状態・再試行ハンドラを返す。
 * onCleanup により ObjectURL を明示解放する。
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
    setHasError(false)
    setReloadNonce((prev) => prev + 1)
  }

  const onImageError = () => {
    setHasError(true)
  }

  createEffect(() => {
    const id = imageId()
    reloadNonce()

    if (!id) {
      setObjectUrl(null)
      setIsLoading(false)
      setHasError(false)
      return
    }

    let cancelled = false
    let createdUrl: string | null = null
    setObjectUrl(null)
    setIsLoading(true)
    setHasError(false)

    void loadBlob(id)
      .then((blob) => {
        if (cancelled) return
        if (!blob) {
          setObjectUrl(null)
          setIsLoading(false)
          setHasError(true)
          return
        }
        createdUrl = URL.createObjectURL(blob)
        setObjectUrl(createdUrl)
        setIsLoading(false)
        setHasError(false)
      })
      .catch(() => {
        if (!cancelled) {
          setObjectUrl(null)
          setIsLoading(false)
          setHasError(true)
        }
      })

    onCleanup(() => {
      cancelled = true
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    })
  })

  return {
    imageUrl: objectUrl,
    isLoading,
    hasError,
    retry,
    onImageError,
  }
}
