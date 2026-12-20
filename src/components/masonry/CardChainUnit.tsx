import type { Note, NoteChain } from '../../types'
import { CardItem } from './CardItem'

interface CardChainUnitProps {
  chain: NoteChain
  onNoteClick: (
    note: Note,
    modifiers?: { metaKey?: boolean; ctrlKey?: boolean },
  ) => void
  onNoteLongPress?: (note: Note) => void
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

export function CardChainUnit(props: CardChainUnitProps) {
  const head = () => props.chain[0]
  const linkedCount = () => Math.max(0, props.chain.length - 1)
  const isLinked = () =>
    linkedCount() === 0 && (props.linkedNoteIds?.has(head().id) ?? false)

  return (
    <CardItem
      note={head()}
      onClick={props.onNoteClick}
      onLongPress={props.onNoteLongPress}
      onTagClick={props.onTagClick}
      loadImageBlob={props.loadImageBlob}
      onImageClick={props.onImageClick}
      isReadOnly={props.isReadOnly}
      isSelected={props.isSelected}
      isFocused={props.isFocused}
      linkedCount={linkedCount()}
      isLinked={isLinked()}
      disableInnerTabFocus={true}
      showNoteDate={props.showNoteDate}
      noteDateFormat={props.noteDateFormat}
    />
  )
}
