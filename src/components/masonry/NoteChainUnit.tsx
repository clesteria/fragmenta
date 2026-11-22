import type { Note, NoteChain } from '../../types'
import { NoteCard } from './NoteCard'

interface NoteChainUnitProps {
  chain: NoteChain
  onNoteClick: (note: Note) => void
  onTagClick?: (tagId: string) => void
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  onImageClick?: (imageId: string) => void
  isReadOnly?: boolean
  isSelectionMode?: boolean
  isSelected?: boolean
}

export function NoteChainUnit({
  chain,
  onNoteClick,
  onTagClick,
  loadImageBlob,
  onImageClick,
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
      loadImageBlob={loadImageBlob}
      onImageClick={onImageClick}
      isReadOnly={isReadOnly}
      isSelectionMode={isSelectionMode}
      isSelected={isSelected}
      linkedCount={linkedCount}
    />
  )
}
