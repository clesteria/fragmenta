import { Pin } from 'lucide-react'
import { useNoteImage } from '../../hooks'
import type { Note } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getNoteColorClass } from '../noteColors'

interface NoteCardProps {
  note: Note
  onClick: (note: Note) => void
  onTagClick?: (tagId: string) => void
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  onImageClick?: (imageId: string) => void
  /** 閲覧専用モード時はカードクリックによる編集モーダル起動を無効化する */
  isReadOnly?: boolean
  /** 一括編集用の複数選択モード中か */
  isSelectionMode?: boolean
  /** 選択状態か */
  isSelected?: boolean
  /** このヘッドから連結している後続ノートの件数 */
  linkedCount?: number
}

const EMPTY_IMAGE_LOADER = async () => null

export function NoteCard({
  note,
  onClick,
  onTagClick,
  loadImageBlob,
  onImageClick,
  isReadOnly = false,
  isSelectionMode = false,
  isSelected = false,
  linkedCount = 0,
}: NoteCardProps) {
  const imageUrl = useNoteImage(
    note.image_id,
    loadImageBlob ?? EMPTY_IMAGE_LOADER,
  )
  const hasMetadataRow = note.is_pinned || note.tags.length > 0
  const hasLinkedNotes = linkedCount > 0

  const cardElement = (
    <article
      onClick={isReadOnly ? undefined : () => onClick(note)}
      aria-selected={isSelectionMode ? isSelected : undefined}
      className={`group relative z-10 rounded-sm border p-2.5 shadow-xs transition-all ${
        isReadOnly
          ? ''
          : 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md'
      } ${getNoteColorClass(note.color)} ${
        isSelectionMode && isSelected
          ? 'bg-[#eef3fe]! shadow-md ring-2 ring-[#4078f2] dark:bg-[#2a3444]! dark:ring-[#61afef]'
          : isSelectionMode
            ? 'hover:ring-2 hover:ring-[#4078f2]/40 dark:hover:ring-[#61afef]/40'
            : ''
      }`}
    >
      {/* メタデータ領域（ピン・タグ） */}
      {hasMetadataRow && (
        <div className="flex items-start justify-between gap-2 px-1 pb-2">
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            {note.is_pinned && (
              <span
                title="ピン留め"
                aria-label="ピン留め"
                className="mr-0.5 inline-flex shrink-0 items-center"
              >
                <Pin className="h-3.5 w-3.5 fill-[#c18401] text-[#c18401] dark:fill-[#e5c07b] dark:text-[#e5c07b]" aria-hidden="true" />
              </span>
            )}
            {note.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={(e) => {
                  if (isSelectionMode) return
                  e.stopPropagation()
                  onTagClick?.(tag.id)
                }}
                className="rounded-full bg-black/6 px-2 py-0.5 text-[11px] font-medium text-[#383a42] transition-colors hover:bg-[#e2e8f8] hover:text-[#2850a7] dark:bg-white/8 dark:text-[#abb2bf] dark:hover:bg-[#3e4451] dark:hover:text-[#61afef]"
              >
                {tag.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 本文（カード本体と一体化した高コントラスト表示 + Markdownレンダリング） */}
      {note.content && (
        <div className="markdown-body line-clamp-12 px-1 py-0.5 text-[#383a42] dark:text-[#abb2bf]">
          <MarkdownRenderer content={note.content} />
        </div>
      )}

      {/* 添付画像サムネイル（固定高さでレイアウト崩れを防止） */}
      {note.image_id && (
        <div className={note.content ? 'mt-2' : ''}>
          {imageUrl ? (
            <button
              type="button"
              onClick={(e) => {
                if (isSelectionMode) return
                e.stopPropagation()
                onImageClick?.(note.image_id!)
              }}
              title="クリックして画像を拡大表示"
              aria-label="添付画像を拡大表示"
              className="block h-32 w-full overflow-hidden rounded-lg border border-black/8 bg-black/5 dark:border-white/8 dark:bg-black/20"
            >
              <img
                src={imageUrl}
                alt="添付画像"
                className="h-full w-full object-cover transition-transform duration-200 hover:scale-[1.02]"
              />
            </button>
          ) : (
            <div className="h-32 w-full animate-pulse rounded-lg bg-black/6 dark:bg-white/6" />
          )}
        </div>
      )}
    </article>
  )

  if (!hasLinkedNotes) {
    return cardElement
  }

  return (
    <div
      className={`relative ${linkedCount >= 2 ? 'pr-2 pb-2' : 'pr-1 pb-1'}`}
    >
      {linkedCount >= 2 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-2 right-0 bottom-0 left-2 rounded-sm border border-[#dbdbdc] bg-[#f4f4f6] shadow-2xs dark:border-[#3e4451] dark:bg-[#21252b]"
        />
      )}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-sm border border-[#dbdbdc] bg-[#fafafa] shadow-2xs dark:border-[#3e4451] dark:bg-[#272c36] ${
          linkedCount >= 2
            ? 'top-1 right-1 bottom-1 left-1'
            : 'top-1 right-0 bottom-0 left-1'
        }`}
      />
      {cardElement}
    </div>
  )
}
