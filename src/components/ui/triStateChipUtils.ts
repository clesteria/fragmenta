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
      return `含む: ${label}`
    case 'exclude':
      return `除外: ${label}`
    case 'none':
      return label
  }
}
