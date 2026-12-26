import { createEffect } from 'solid-js'

export interface UseInfiniteScrollOptions {
  /** 追加読み込み可能かどうか */
  hasMore: () => boolean
  /** センチネルが交差した際に次バッチを追加する処理 */
  onLoadMore: () => void
  /** 監視対象のセンチネル要素 */
  sentinel: () => Element | null | undefined
  /** IntersectionObserver の root 要素（省略時はビューポート） */
  root?: () => Element | null | undefined
  /** IntersectionObserver の rootMargin */
  rootMargin?: string
  /** IntersectionObserver 非対応環境向けの全件展開処理 */
  onFallbackLoadAll?: () => void
  /** 監視を再登録するきっかけとなる値（件数・列数など） */
  version?: () => unknown
}

/**
 * センチネル要素の可視領域交差を監視し、無限スクロールの追加読み込みを発火する共通フック。
 * `root` を指定すると任意の内側スクロールコンテナを基準に監視できる。
 */
export function useInfiniteScroll(options: UseInfiniteScrollOptions): void {
  createEffect(
    () => {
      const more = options.hasMore()
      options.version?.()
      if (!more) return null
      const sentinel = options.sentinel() ?? null
      if (!sentinel) return null
      return { sentinel, root: options.root?.() ?? null }
    },
    (target) => {
      if (!target) return

      if (typeof IntersectionObserver === 'undefined') {
        options.onFallbackLoadAll?.()
        return
      }

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            options.onLoadMore()
          }
        },
        {
          root: target.root,
          rootMargin: options.rootMargin ?? '800px 0px',
        },
      )
      observer.observe(target.sentinel)
      return () => observer.disconnect()
    },
  )
}
