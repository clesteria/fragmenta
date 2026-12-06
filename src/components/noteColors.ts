import type { NoteColor } from '../types'

export interface NoteColorOption {
  id: NoteColor
  label: string
  /** テーマ標準背景 + 左端アクセントボーダーによる付箋カード配色 */
  cardClass: string
  /** カラーパレット選択用のスウォッチ配色 */
  swatchClass: string
}

const BASE_CARD_CLASS =
  'bg-th-surface border-th-border-strong border-l-[6px]'

export const NOTE_COLORS: NoteColorOption[] = [
  {
    id: 'default',
    label: 'デフォルト',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-default`,
    swatchClass:
      'bg-th-note-default-swatch-bg border-th-note-default-swatch-border',
  },
  {
    id: 'red',
    label: 'レッド',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-red`,
    swatchClass: 'bg-th-note-red border-th-note-red-border',
  },
  {
    id: 'amber',
    label: 'アンバー',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-amber`,
    swatchClass:
      'bg-th-note-amber border-th-note-amber-border',
  },
  {
    id: 'green',
    label: 'グリーン',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-green`,
    swatchClass:
      'bg-th-note-green border-th-note-green-border',
  },
  {
    id: 'blue',
    label: 'ブルー',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-blue`,
    swatchClass: 'bg-th-note-blue border-th-note-blue-border',
  },
  {
    id: 'purple',
    label: 'パープル',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-purple`,
    swatchClass:
      'bg-th-note-purple border-th-note-purple-border',
  },
  {
    id: 'gray',
    label: 'グレー',
    cardClass: `${BASE_CARD_CLASS} border-l-th-note-gray`,
    swatchClass: 'bg-th-note-gray border-th-note-gray-border',
  },
]

export function getNoteColorClass(color: NoteColor | null): string {
  const found = NOTE_COLORS.find((c) => c.id === color)
  return found ? found.cardClass : NOTE_COLORS[0].cardClass
}
