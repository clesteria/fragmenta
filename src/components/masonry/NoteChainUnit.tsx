import { memo } from 'react'
import type { Note, NoteChain } from '../../types'
import { NoteCard } from './NoteCard'

interface NoteChainUnitProps {
  chain: NoteChain
  onNoteClick: (note: Note) => void
  onTagClick?: (tagId: string) => void
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  onImageClick?: (imageId: string) => void
  isReadOnly?: boolean
  isSelected?: boolean
  isFocused?: boolean
  linkedNoteIds?: ReadonlySet<string>
  showNoteDate?: boolean
  noteDateFormat?: string
}

export const NoteChainUnit = memo(function NoteChainUnit({
  chain,
  onNoteClick,
  onTagClick,
  loadImageBlob,
  onImageClick,
  isReadOnly = false,
  isSelected = false,
  isFocused = false,
  linkedNoteIds,
  showNoteDate,
  noteDateFormat,
}: NoteChainUnitProps) {
  const head = chain[0]
  const linkedCount = Math.max(0, chain.length - 1)
  const isLinked = linkedCount === 0 && (linkedNoteIds?.has(head.id) ?? false)

  return (
    <NoteCard
      note={head}
      onClick={onNoteClick}
      onTagClick={onTagClick}
      loadImageBlob={loadImageBlob}
      onImageClick={onImageClick}
      isReadOnly={isReadOnly}
      isSelected={isSelected}
      isFocused={isFocused}
      linkedCount={linkedCount}
      isLinked={isLinked}
      showNoteDate={showNoteDate}
      noteDateFormat={noteDateFormat}
    />
  )
})
