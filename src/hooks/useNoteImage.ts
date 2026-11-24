import { useEffect, useState } from 'react'

/**
 * imageId に対応する画像 Blob をリポジトリ経由で取得し、ObjectURL を返すフック。
 */
export function useNoteImage(
  imageId: string | null | undefined,
  loadBlob: (id: string) => Promise<Blob | null>,
): string | null {
  const [objectUrl, setObjectUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!imageId) {
      setObjectUrl(null)
      return
    }

    let cancelled = false
    let createdUrl: string | null = null

    void loadBlob(imageId)
      .then((blob) => {
        if (cancelled) return
        if (!blob) {
          setObjectUrl(null)
          return
        }
        createdUrl = URL.createObjectURL(blob)
        setObjectUrl(createdUrl)
      })
      .catch(() => {
        if (!cancelled) {
          setObjectUrl(null)
        }
      })

    return () => {
      cancelled = true
      if (createdUrl) {
        URL.revokeObjectURL(createdUrl)
      }
    }
  }, [imageId, loadBlob])

  return objectUrl
}
