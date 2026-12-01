import type { Note, NoteChain } from '../../types'
import { NoteCard } from './NoteCard'

interface NoteChainUnitProps {
  chain: NoteChain
  onNoteClick: (note: Note) => void
  onNoteLongPress?: (note: Note) => void
  onTagClick?: (tagId: string) => void
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  onImageClick?: (imageId: string) => void
  isReadOnly?: boolean
  isSelected?: boolean
  linkedNoteIds?: ReadonlySet<string>
}

export function NoteChainUnit({
  chain,
  onNoteClick,
  onNoteLongPress,
  onTagClick,
  loadImageBlob,
  onImageClick,
  isReadOnly = false,
  isSelected = false,
  linkedNoteIds,
}: NoteChainUnitProps) {
  const head = chain[0]
  const linkedCount = Math.max(0, chain.length - 1)
  const isLinked = linkedCount === 0 && (linkedNoteIds?.has(head.id) ?? false)

  return (
    <NoteCard
      note={head}
      onClick={onNoteClick}
      onLongPress={onNoteLongPress}
      onTagClick={onTagClick}
      loadImageBlob={loadImageBlob}
      onImageClick={onImageClick}
      isReadOnly={isReadOnly}
      isSelected={isSelected}
      linkedCount={linkedCount}
      isLinked={isLinked}
    />
  )
}
