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
  'bg-[var(--th-surface)] border-[var(--th-border-strong)] border-l-[6px]'

export const NOTE_COLORS: NoteColorOption[] = [
  {
    id: 'default',
    label: 'デフォルト',
    cardClass: `${BASE_CARD_CLASS} border-l-[var(--th-note-default)]`,
    swatchClass:
      'bg-[var(--th-note-default-swatch-bg)] border-[var(--th-note-default-swatch-border)]',
  },
  {
    id: 'red',
    label: 'レッド',
    cardClass: `${BASE_CARD_CLASS} border-l-[var(--th-note-red)]`,
    swatchClass:
      'bg-[var(--th-note-red)] border-[var(--th-note-red-border)]',
  },
  {
    id: 'amber',
    label: 'アンバー',
    cardClass: `${BASE_CARD_CLASS} border-l-[var(--th-note-amber)]`,
    swatchClass:
      'bg-[var(--th-note-amber)] border-[var(--th-note-amber-border)]',
  },
  {
    id: 'green',
    label: 'グリーン',
    cardClass: `${BASE_CARD_CLASS} border-l-[var(--th-note-green)]`,
    swatchClass:
      'bg-[var(--th-note-green)] border-[var(--th-note-green-border)]',
  },
  {
    id: 'blue',
    label: 'ブルー',
    cardClass: `${BASE_CARD_CLASS} border-l-[var(--th-note-blue)]`,
    swatchClass:
      'bg-[var(--th-note-blue)] border-[var(--th-note-blue-border)]',
  },
  {
    id: 'purple',
    label: 'パープル',
    cardClass: `${BASE_CARD_CLASS} border-l-[var(--th-note-purple)]`,
    swatchClass:
      'bg-[var(--th-note-purple)] border-[var(--th-note-purple-border)]',
  },
  {
    id: 'gray',
    label: 'グレー',
    cardClass: `${BASE_CARD_CLASS} border-l-[var(--th-note-gray)]`,
    swatchClass:
      'bg-[var(--th-note-gray)] border-[var(--th-note-gray-border)]',
  },
]

export function getNoteColorClass(color: NoteColor | null): string {
  const found = NOTE_COLORS.find((c) => c.id === color)
  return found ? found.cardClass : NOTE_COLORS[0].cardClass
}
