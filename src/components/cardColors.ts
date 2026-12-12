import type { NoteColor } from '../types'

export interface CardColorOption {
  id: NoteColor
  label: string
  ariaLabel: string
  /** テーマ標準背景 + 左端アクセントボーダーによる付箋カード配色 */
  cardClass: string
  /** カラーパレット選択用のスウォッチ配色 */
  swatchClass: string
}

const BASE_CARD_CLASS = 'bg-th-surface border-th-border-strong border-l-[6px]'

export const CARD_COLORS: CardColorOption[] = [
  {
    id: 'default',
    label: 'Default',
    ariaLabel: 'Default',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-default`,
    swatchClass:
      'bg-th-note-default-swatch-bg border-th-note-default-swatch-border',
  },
  {
    id: 'red',
    label: 'Red',
    ariaLabel: 'Red',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-red`,
    swatchClass: 'bg-th-note-red border-th-note-red-border',
  },
  {
    id: 'amber',
    label: 'Amber',
    ariaLabel: 'Amber',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-amber`,
    swatchClass: 'bg-th-note-amber border-th-note-amber-border',
  },
  {
    id: 'green',
    label: 'Green',
    ariaLabel: 'Green',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-green`,
    swatchClass: 'bg-th-note-green border-th-note-green-border',
  },
  {
    id: 'blue',
    label: 'Blue',
    ariaLabel: 'Blue',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-blue`,
    swatchClass: 'bg-th-note-blue border-th-note-blue-border',
  },
  {
    id: 'purple',
    label: 'Purple',
    ariaLabel: 'Purple',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-purple`,
    swatchClass: 'bg-th-note-purple border-th-note-purple-border',
  },
  {
    id: 'gray',
    label: 'Gray',
    ariaLabel: 'Gray',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-gray`,
    swatchClass: 'bg-th-note-gray border-th-note-gray-border',
  },
]

export function getCardColorClass(color: NoteColor | null): string {
  const found = CARD_COLORS.find((c) => c.id === color)
  return found ? found.cardClass : CARD_COLORS[0].cardClass
}
