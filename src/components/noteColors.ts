import type { NoteColor } from '../types'

export interface NoteColorOption {
  id: NoteColor
  label: string
  /** One Light / One Dark Pro それぞれで彩度・明度を調整したカード配色 */
  cardClass: string
  /** カラーパレット選択用のスウォッチ配色 */
  swatchClass: string
}

export const NOTE_COLORS: NoteColorOption[] = [
  {
    id: 'default',
    label: 'デフォルト',
    cardClass:
      'bg-white border-[#dbdbdc] dark:bg-[#2c313c] dark:border-[#3e4451]',
    swatchClass:
      'bg-white border-[#c8c8cc] dark:bg-[#2c313c] dark:border-[#5c6370]',
  },
  {
    id: 'red',
    label: 'レッド',
    cardClass:
      'bg-[#fdecef] border-[#f2c6ce] dark:bg-[#3f292e] dark:border-[#6e424a]',
    swatchClass:
      'bg-[#f6cbd3] border-[#e49aa7] dark:bg-[#6e3a42] dark:border-[#9e5560]',
  },
  {
    id: 'amber',
    label: 'アンバー',
    cardClass:
      'bg-[#fdf4df] border-[#edd6a4] dark:bg-[#3b3325] dark:border-[#695738]',
    swatchClass:
      'bg-[#f6e0ae] border-[#dfb96c] dark:bg-[#6b5732] dark:border-[#a0814b]',
  },
  {
    id: 'green',
    label: 'グリーン',
    cardClass:
      'bg-[#eaf7ec] border-[#bde3c4] dark:bg-[#26382c] dark:border-[#3f624b]',
    swatchClass:
      'bg-[#c4ebd0] border-[#88cc99] dark:bg-[#33573f] dark:border-[#4f8761]',
  },
  {
    id: 'blue',
    label: 'ブルー',
    cardClass:
      'bg-[#ebf3fe] border-[#bfd7fa] dark:bg-[#263344] dark:border-[#3f5978]',
    swatchClass:
      'bg-[#c5dcfb] border-[#8bb4f2] dark:bg-[#314c6e] dark:border-[#4d78ad]',
  },
  {
    id: 'purple',
    label: 'パープル',
    cardClass:
      'bg-[#f4ecfd] border-[#d9c2f6] dark:bg-[#352a42] dark:border-[#5a4573]',
    swatchClass:
      'bg-[#dfc9fa] border-[#b892ec] dark:bg-[#523d6b] dark:border-[#7d5ea3]',
  },
  {
    id: 'gray',
    label: 'グレー',
    cardClass:
      'bg-[#f0f0f2] border-[#d1d1d6] dark:bg-[#323640] dark:border-[#4b5263]',
    swatchClass:
      'bg-[#d8d8de] border-[#b4b4be] dark:bg-[#494f5c] dark:border-[#6c7385]',
  },
]

export function getNoteColorClass(color: NoteColor | null): string {
  const found = NOTE_COLORS.find((c) => c.id === color)
  return found ? found.cardClass : NOTE_COLORS[0].cardClass
}
