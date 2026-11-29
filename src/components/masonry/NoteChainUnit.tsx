import type { Note, NoteChain } from '../../types'
import { NoteCard } from './NoteCard'

interface NoteChainUnitProps {
  chain: NoteChain
  onNoteClick: (note: Note) => void
  onEditNote?: (note: Note) => void
  onCreateLinkedNote?: (note: Note) => void
  onCopyNote?: (note: Note) => void
  onTogglePinNote?: (note: Note) => void
  onStartSelectionNote?: (note: Note) => void
  onDeleteNote?: (note: Note) => void
  onTagClick?: (tagId: string) => void
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  onImageClick?: (imageId: string) => void
  isReadOnly?: boolean
  isSelectionMode?: boolean
  isSelected?: boolean
  linkedNoteIds?: ReadonlySet<string>
}

export function NoteChainUnit({
  chain,
  onNoteClick,
  onEditNote,
  onCreateLinkedNote,
  onCopyNote,
  onTogglePinNote,
  onStartSelectionNote,
  onDeleteNote,
  onTagClick,
  loadImageBlob,
  onImageClick,
  isReadOnly = false,
  isSelectionMode = false,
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
      onEdit={onEditNote}
      onCreateLinkedNote={onCreateLinkedNote}
      onCopy={onCopyNote}
      onTogglePin={onTogglePinNote}
      onStartSelection={onStartSelectionNote}
      onDelete={onDeleteNote}
      onTagClick={onTagClick}
      loadImageBlob={loadImageBlob}
      onImageClick={onImageClick}
      isReadOnly={isReadOnly}
      isSelectionMode={isSelectionMode}
      isSelected={isSelected}
      linkedCount={linkedCount}
      isLinked={isLinked}
    />
  )
}
