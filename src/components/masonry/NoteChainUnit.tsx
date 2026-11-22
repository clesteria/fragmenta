import type { Note, NoteChain } from '../../types'
import { NoteCard } from './NoteCard'

interface NoteChainUnitProps {
  chain: NoteChain
  onNoteClick: (note: Note) => void
  onTagClick?: (tagId: string) => void
  isReadOnly?: boolean
  isSelectionMode?: boolean
  isSelected?: boolean
}

export function NoteChainUnit({
  chain,
  onNoteClick,
  onTagClick,
  isReadOnly = false,
  isSelectionMode = false,
  isSelected = false,
}: NoteChainUnitProps) {
  const head = chain[0]
  const linkedCount = Math.max(0, chain.length - 1)

  return (
    <NoteCard
      note={head}
      onClick={onNoteClick}
      onTagClick={onTagClick}
      isReadOnly={isReadOnly}
      isSelectionMode={isSelectionMode}
      isSelected={isSelected}
      linkedCount={linkedCount}
    />
  )
}
