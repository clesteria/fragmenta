import { useState } from 'react'
import { ArrowDown } from 'lucide-react'
import type { Note, NoteChain } from '../../types'
import { NoteCard } from './NoteCard'

interface NoteChainUnitProps {
  chain: NoteChain
  onNoteClick: (note: Note) => void
  onTagClick?: (tagId: string) => void
  onTogglePin?: (note: Note) => void
}

export function NoteChainUnit({
  chain,
  onNoteClick,
  onTagClick,
  onTogglePin,
}: NoteChainUnitProps) {
  const [isHovered, setIsHovered] = useState(false)
  const [isLocked, setIsLocked] = useState(false)

  if (chain.length === 1) {
    return (
      <NoteCard
        note={chain[0]}
        onClick={onNoteClick}
        onTagClick={onTagClick}
        onTogglePin={onTogglePin}
      />
    )
  }

  const head = chain[0]
  const rest = chain.slice(1)
  const isExpanded = isHovered || isLocked

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="flex flex-col"
    >
      <NoteCard
        note={head}
        onClick={onNoteClick}
        onTagClick={onTagClick}
        onTogglePin={onTogglePin}
        chainCount={chain.length}
        isChainLocked={isLocked}
        onToggleChainLock={() => setIsLocked((prev) => !prev)}
      />

      {isExpanded && (
        <div className="flex flex-col">
          {rest.map((note) => (
            <div key={note.id} className="flex flex-col">
              <div
                className="flex flex-col items-center py-0.5 text-[#c18401] dark:text-[#e5c07b]"
                aria-hidden="true"
              >
                <div className="h-2.5 w-0.5 bg-[#c18401]/45 dark:bg-[#e5c07b]/45" />
                <ArrowDown className="h-3.5 w-3.5" />
              </div>
              <NoteCard
                note={note}
                onClick={onNoteClick}
                onTagClick={onTagClick}
                onTogglePin={onTogglePin}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
