import { useEffect, useRef, useState, type ReactNode } from 'react'

interface FloatingPresenceProps {
  isOpen: boolean
  exitDurationMs?: number
  children: (state: { isExiting: boolean }) => ReactNode
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/**
 * 下部フローティングバーやトーストの退場アニメーション完了までマウントを維持するラッパー。
 */
export function FloatingPresence({
  isOpen,
  exitDurationMs = 160,
  children,
}: FloatingPresenceProps) {
  const [shouldRender, setShouldRender] = useState(isOpen)
  const [isExiting, setIsExiting] = useState(false)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }

    if (isOpen) {
      setShouldRender(true)
      setIsExiting(false)
      return
    }

    if (!shouldRender) return

    if (prefersReducedMotion()) {
      setIsExiting(false)
      setShouldRender(false)
      return
    }

    setIsExiting(true)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      setIsExiting(false)
      setShouldRender(false)
    }, exitDurationMs)

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [isOpen, exitDurationMs, shouldRender])

  if (!shouldRender) return null

  return <>{children({ isExiting })}</>
}
