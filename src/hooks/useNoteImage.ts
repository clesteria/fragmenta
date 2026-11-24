import { useCallback, useEffect, useState } from 'react'

export interface UseNoteImageResult {
  imageUrl: string | null
  isLoading: boolean
  hasError: boolean
  retry: () => void
  onImageError: () => void
}

/**
 * imageId に対応する画像 Blob をリポジトリ経由で取得し、ObjectURL と読み込み状態・再試行ハンドラを返すフック。
 */
export function useNoteImage(
  imageId: string | null | undefined,
  loadBlob: (id: string) => Promise<Blob | null>,
): UseNoteImageResult {
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [reloadNonce, setReloadNonce] = useState(0)

  const retry = useCallback(() => {
    setHasError(false)
    setReloadNonce((prev) => prev + 1)
  }, [])

  const onImageError = useCallback(() => {
    setHasError(true)
  }, [])

  useEffect(() => {
    if (!imageId) {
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

    void loadBlob(imageId)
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

    return () => {
      cancelled = true
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [imageId, loadBlob, reloadNonce])

  return {
    imageUrl: objectUrl,
    isLoading,
    hasError,
    retry,
    onImageError,
  }
}
