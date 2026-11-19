import type { Note, NoteChain } from '../../types'
import { NoteCard } from './NoteCard'

interface NoteChainUnitProps {
  chain: NoteChain
  onNoteClick: (note: Note) => void
  onTagClick?: (tagId: string) => void
  isReadOnly?: boolean
}

export function NoteChainUnit({
  chain,
  onNoteClick,
  onTagClick,
  isReadOnly = false,
}: NoteChainUnitProps) {
  const head = chain[0]
  const linkedCount = Math.max(0, chain.length - 1)

  return (
    <NoteCard
      note={head}
      onClick={onNoteClick}
      onTagClick={onTagClick}
      isReadOnly={isReadOnly}
      linkedCount={linkedCount}
    />
  )
}
