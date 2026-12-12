export type TriStateChipMode = 'include' | 'exclude' | 'none'

/**
 * 3 状態（include / exclude / none）に応じた支援技術向け aria-label を生成する。
 */
export function resolveTriStateChipAriaLabel(
  mode: TriStateChipMode,
  label: string,
): string {
  switch (mode) {
    case 'include':
      return `Include: ${label}`
    case 'exclude':
      return `Exclude: ${label}`
    case 'none':
      return label
  }
}
