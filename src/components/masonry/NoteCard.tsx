import { useEffect, useRef, useState } from 'react'
import { MoreVertical, Pencil, Pin, PinOff } from 'lucide-react'
import { useNoteImage } from '../../hooks'
import type { Note } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getNoteColorClass } from '../noteColors'

interface NoteCardProps {
  note: Note
  onClick: (note: Note) => void
  onEdit?: (note: Note) => void
  onTogglePin?: (note: Note) => void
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
  /** フォーカスビュー等、ホバー時の浮き上がり移動・ポインターを抑止するか */
  disableHoverLift?: boolean
}

const EMPTY_IMAGE_LOADER = async () => null

export function NoteCard({
  note,
  onClick,
  onEdit,
  onTogglePin,
  onTagClick,
  loadImageBlob,
  onImageClick,
  isReadOnly = false,
  isSelectionMode = false,
  isSelected = false,
  linkedCount = 0,
  disableHoverLift = false,
}: NoteCardProps) {
  const imageUrl = useNoteImage(
    note.image_id,
    loadImageBlob ?? EMPTY_IMAGE_LOADER,
  )
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [openUpward, setOpenUpward] = useState(false)
  const menuContainerRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  const hasMetadataRow = note.is_pinned || note.tags.length > 0
  const hasLinkedNotes = linkedCount > 0
  const canShowMenu =
    !isReadOnly && !isSelectionMode && (onEdit !== undefined || onTogglePin !== undefined)

  // メニュー外クリック・Escapeキーで閉じる
  useEffect(() => {
    if (!isMenuOpen) return
    const handlePointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setIsMenuOpen(false)
      }
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.stopImmediatePropagation()
        setIsMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isMenuOpen])

  // 選択モードや閲覧専用に切り替わった場合はメニューを閉じる
  useEffect(() => {
    if (isReadOnly || isSelectionMode) {
      setIsMenuOpen(false)
    }
  }, [isReadOnly, isSelectionMode])

  const handleToggleMenu = (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!isMenuOpen && menuButtonRef.current) {
      const rect = menuButtonRef.current.getBoundingClientRect()
      setOpenUpward(window.innerHeight - rect.bottom < 120)
    }
    setIsMenuOpen((prev) => !prev)
  }

  const cardElement = (
    <article
      onClick={isReadOnly ? undefined : () => onClick(note)}
      aria-selected={isSelectionMode ? isSelected : undefined}
      className={`group relative rounded-sm border p-2.5 shadow-xs transition-all ${
        isMenuOpen ? 'z-30' : 'z-10'
      } ${
        isReadOnly || disableHoverLift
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
      {/* カード右上アクションメニュー（PCはホバー時のみ、モバイルは薄く常時表示） */}
      {canShowMenu && (
        <div
          ref={menuContainerRef}
          onClick={(e) => e.stopPropagation()}
          className="absolute top-1.5 right-1.5 z-20"
        >
          <button
            ref={menuButtonRef}
            type="button"
            onClick={handleToggleMenu}
            aria-label="付箋の操作メニュー"
            aria-haspopup="menu"
            aria-expanded={isMenuOpen}
            className={`rounded-md bg-white/85 p-1 text-[#696c77] transition-opacity backdrop-blur-[1px] dark:bg-[#2c313c]/85 dark:text-[#9da5b4] ${
              isMenuOpen
                ? 'bg-black/8 text-[#383a42] opacity-100 dark:bg-white/12 dark:text-[#d7dae0]'
                : 'opacity-65 hover:bg-black/8 hover:text-[#383a42] hover:opacity-100 dark:hover:bg-white/10 dark:hover:text-[#d7dae0] [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-focus-within:opacity-100 [@media(hover:hover)]:group-hover:opacity-100'
            }`}
          >
            <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {isMenuOpen && (
            <div
              role="menu"
              className={`absolute right-0 z-30 min-w-[148px] rounded-xl border border-[#dbdbdc] bg-white py-1 shadow-xl dark:border-[#3e4451] dark:bg-[#21252b] ${
                openUpward ? 'bottom-full mb-1' : 'top-full mt-1'
              }`}
            >
              {onEdit && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsMenuOpen(false)
                    onEdit(note)
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[#383a42] hover:bg-[#e2e8f8] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#696c77] dark:text-[#9da5b4]" aria-hidden="true" />
                  <span>編集</span>
                </button>
              )}
              {onTogglePin && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setIsMenuOpen(false)
                    onTogglePin(note)
                  }}
                  className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[#383a42] hover:bg-[#e2e8f8] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                >
                  {note.is_pinned ? (
                    <>
                      <PinOff className="h-3.5 w-3.5 text-[#c18401] dark:text-[#e5c07b]" aria-hidden="true" />
                      <span>ピン留めを外す</span>
                    </>
                  ) : (
                    <>
                      <Pin className="h-3.5 w-3.5 text-[#696c77] dark:text-[#9da5b4]" aria-hidden="true" />
                      <span>ピン留めする</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* メタデータ領域（ピン・タグ） */}
      {hasMetadataRow && (
        <div
          className={`flex items-start justify-between gap-2 px-1 pb-2 ${
            canShowMenu ? 'pr-7' : ''
          }`}
        >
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
      className={`relative ${isMenuOpen ? 'z-30' : ''} ${
        linkedCount >= 2 ? 'pr-2 pb-2' : 'pr-1 pb-1'
      }`}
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
