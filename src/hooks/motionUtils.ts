/**
 * OS/ブラウザの「視差効果を減らす（prefers-reduced-motion: reduce）」設定が有効か判定する。
 */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  )
}
