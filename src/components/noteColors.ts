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
  'bg-white border-[#dbdbdc] border-l-[6px] dark:bg-[#2c313c] dark:border-[#3e4451]'

export const NOTE_COLORS: NoteColorOption[] = [
  {
    id: 'default',
    label: 'デフォルト',
    cardClass: `${BASE_CARD_CLASS} border-l-[#c8c8cc] dark:border-l-[#4b5263]`,
    swatchClass:
      'bg-white border-[#c8c8cc] dark:bg-[#2c313c] dark:border-[#5c6370]',
  },
  {
    id: 'red',
    label: 'レッド',
    cardClass: `${BASE_CARD_CLASS} border-l-[#e06c75] dark:border-l-[#e06c75]`,
    swatchClass:
      'bg-[#e06c75] border-[#c4555e] dark:bg-[#e06c75] dark:border-[#f08b93]',
  },
  {
    id: 'amber',
    label: 'アンバー',
    cardClass: `${BASE_CARD_CLASS} border-l-[#d19a66] dark:border-l-[#e5c07b]`,
    swatchClass:
      'bg-[#d19a66] border-[#b8824e] dark:bg-[#e5c07b] dark:border-[#f0d29c]',
  },
  {
    id: 'green',
    label: 'グリーン',
    cardClass: `${BASE_CARD_CLASS} border-l-[#50a14f] dark:border-l-[#98c379]`,
    swatchClass:
      'bg-[#50a14f] border-[#3d853c] dark:bg-[#98c379] dark:border-[#b3d699]',
  },
  {
    id: 'blue',
    label: 'ブルー',
    cardClass: `${BASE_CARD_CLASS} border-l-[#4078f2] dark:border-l-[#61afef]`,
    swatchClass:
      'bg-[#4078f2] border-[#2c5fd1] dark:bg-[#61afef] dark:border-[#8cc7f5]',
  },
  {
    id: 'purple',
    label: 'パープル',
    cardClass: `${BASE_CARD_CLASS} border-l-[#a626a4] dark:border-l-[#c678dd]`,
    swatchClass:
      'bg-[#a626a4] border-[#871b85] dark:bg-[#c678dd] dark:border-[#d89ce8]',
  },
  {
    id: 'gray',
    label: 'グレー',
    cardClass: `${BASE_CARD_CLASS} border-l-[#8c8f99] dark:border-l-[#7f848e]`,
    swatchClass:
      'bg-[#8c8f99] border-[#71747d] dark:bg-[#7f848e] dark:border-[#9da3ad]',
  },
]

export function getNoteColorClass(color: NoteColor | null): string {
  const found = NOTE_COLORS.find((c) => c.id === color)
  return found ? found.cardClass : NOTE_COLORS[0].cardClass
}
