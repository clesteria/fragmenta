import { useEffect, useRef, useState } from 'react'
import {
  LayoutGrid,
  Monitor,
  Moon,
  Rows3,
  SlidersHorizontal,
  Sun,
} from 'lucide-react'
import type { ThemePreference } from '../../hooks'
import type { LayoutMode } from '../../types'

interface ViewControlsFloatingProps {
  layoutMode: LayoutMode
  themePreference: ThemePreference
  onToggleLayoutMode: (mode: LayoutMode) => void
  onThemeChange: (preference: ThemePreference) => void
}

const LAYOUT_OPTIONS: {
  value: LayoutMode
  label: string
  icon: typeof LayoutGrid
}[] = [
  { value: 'masonry', label: 'Tile', icon: LayoutGrid },
  { value: 'single', label: 'List', icon: Rows3 },
]

const THEME_OPTIONS: {
  value: ThemePreference
  label: string
  icon: typeof Monitor
}[] = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
]

/**
 * メインカラム右下に配置する表示レイアウト・カラースキーム切替フローティングメニュー。
 */
export function ViewControlsFloating({
  layoutMode,
  themePreference,
  onToggleLayoutMode,
  onThemeChange,
}: ViewControlsFloatingProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }
    window.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const ActiveLayoutIcon = layoutMode === 'single' ? Rows3 : LayoutGrid
  const ActiveThemeIcon =
    themePreference === 'dark'
      ? Moon
      : themePreference === 'light'
        ? Sun
        : Monitor

  return (
    <div ref={containerRef} className="absolute right-4 bottom-4 z-30">
      {isOpen && (
        <div
          role="dialog"
          aria-label="View settings"
          className="mb-2 w-56 rounded-xl border border-[#dbdbdc] bg-white/95 p-3 shadow-xl backdrop-blur-sm dark:border-[#3e4451] dark:bg-[#21252b]/95"
        >
          <div className="space-y-2.5">
            <div>
              <div className="mb-1 text-[10px] font-semibold tracking-wider text-[#696c77] uppercase dark:text-[#7f848e]">
                Layout
              </div>
              <div
                role="group"
                aria-label="Layout"
                className="grid grid-cols-2 gap-1 rounded-lg bg-black/5 p-1 dark:bg-[#181a1f]"
              >
                {LAYOUT_OPTIONS.map(({ value, label, icon: Icon }) => {
                  const active = layoutMode === value
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => onToggleLayoutMode(value)}
                      aria-pressed={active}
                      className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? 'bg-white text-[#383a42] shadow-2xs dark:bg-[#2c313c] dark:text-[#e5c07b]'
                          : 'text-[#696c77] hover:text-[#383a42] dark:text-[#7f848e] dark:hover:text-[#abb2bf]'
                      }`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <div className="mb-1 text-[10px] font-semibold tracking-wider text-[#696c77] uppercase dark:text-[#7f848e]">
                Theme
              </div>
              <div
                role="group"
                aria-label="Theme"
                className="grid grid-cols-3 gap-1 rounded-lg bg-black/5 p-1 dark:bg-[#181a1f]"
              >
                {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
                  const active = themePreference === value
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() => onThemeChange(value)}
                      aria-pressed={active}
                      className={`flex items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition-colors ${
                        active
                          ? 'bg-white text-[#383a42] shadow-2xs dark:bg-[#2c313c] dark:text-[#e5c07b]'
                          : 'text-[#696c77] hover:text-[#383a42] dark:text-[#7f848e] dark:hover:text-[#abb2bf]'
                      }`}
                    >
                      <Icon className="h-3 w-3" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label="View and theme settings"
        title="View & Theme"
        className="flex h-10 items-center gap-1.5 rounded-full border border-[#dbdbdc] bg-white/95 px-3 text-[#383a42] shadow-md backdrop-blur-sm transition-all hover:bg-white hover:shadow-lg dark:border-[#3e4451] dark:bg-[#21252b]/95 dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
      >
        <ActiveLayoutIcon className="h-4 w-4" aria-hidden="true" />
        <ActiveThemeIcon className="h-4 w-4" aria-hidden="true" />
        <SlidersHorizontal className="h-3.5 w-3.5 text-[#a0a1a7] dark:text-[#5c6370]" aria-hidden="true" />
      </button>
    </div>
  )
}
