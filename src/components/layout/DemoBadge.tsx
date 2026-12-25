interface DemoBadgeProps {
  onClick?: () => void
}

/**
 * デモビルド時に TopActionBar へ表示する常時 DEMO バッジ
 */
export function DemoBadge(props: DemoBadgeProps) {
  return (
    <button
      type="button"
      onClick={() => props.onClick?.()}
      title="Demo environment notice"
      aria-label="Demo environment notice"
      class="shrink-0 rounded-md border border-th-warning-border bg-th-warning-soft px-1.5 py-0.5 text-3xs leading-none font-bold tracking-wide text-th-warning-text uppercase transition-opacity hover:opacity-85"
    >
      DEMO
    </button>
  )
}
