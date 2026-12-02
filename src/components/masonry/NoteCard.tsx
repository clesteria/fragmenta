import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Copy,
  ImageOff,
  Link2,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import {
  formatNoteDate,
  resolveNoteDateFormat,
  resolveShowNoteDate,
} from '../../domain'
import { useContextMenu, useNoteImage } from '../../hooks'
import {
  hasExceededMoveThreshold,
  hasTextSelectionWithin,
  LONG_PRESS_DURATION_MS,
  shouldIgnoreNoteContextMenu,
  type Point,
} from '../../hooks/menuUtils'
import type { Note } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getNoteColorClass } from '../noteColors'
import { ContextMenu, MenuItem } from '../ui/ContextMenu'

const SHOW_NOTE_DATE = resolveShowNoteDate(import.meta.env.VITE_SHOW_NOTE_DATE)
const NOTE_DATE_FORMAT = resolveNoteDateFormat(
  import.meta.env.VITE_NOTE_DATE_FORMAT,
)
// 通常クリックの即座な反応と区別するため、90ms 押下継続後から残り 360ms でゆっくり縮小させる
const LONG_PRESS_VISUAL_DELAY_MS = 90

interface NoteCardProps {
  note: Note
  onClick: (note: Note) => void
  /** 一覧カード長押し時のコールバック（フォーカスビュー起動用） */
  onLongPress?: (note: Note) => void
  onEdit?: (note: Note) => void
  onCreateLinkedNote?: (note: Note) => void
  onCopy?: (note: Note) => void
  onTogglePin?: (note: Note) => void
  onDelete?: (note: Note) => void
  onTagClick?: (tagId: string) => void
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  onImageClick?: (imageId: string) => void
  /** 閲覧専用モードか */
  isReadOnly?: boolean
  /** 選択状態か */
  isSelected?: boolean
  /** このヘッドから連結している後続ノートの件数 */
  linkedCount?: number
  /** 非束ね表示時などに連結関係を持つ付箋であることを示すか */
  isLinked?: boolean
  /** フォーカスビュー等、ホバー時の浮き上がり移動・ポインターを抑止するか */
  disableHoverLift?: boolean
  /** 本文の部分選択を許可するか（フォーカスビュー中央カード用。許可時は長押しメニューを無効化） */
  allowTextSelection?: boolean
  /** 明示的なコンテキストメニュー起動ボタンを表示するか */
  showMenuButton?: boolean
}

const EMPTY_IMAGE_LOADER = async () => null

export function NoteCard({
  note,
  onClick,
  onLongPress,
  onEdit,
  onCreateLinkedNote,
  onCopy,
  onTogglePin,
  onDelete,
  onTagClick,
  loadImageBlob,
  onImageClick,
  isReadOnly = false,
  isSelected = false,
  linkedCount = 0,
  isLinked = false,
  disableHoverLift = false,
  allowTextSelection = false,
  showMenuButton = false,
}: NoteCardProps) {
  const {
    imageUrl,
    hasError: hasImageError,
    retry: retryImageLoad,
    onImageError,
  } = useNoteImage(note.image_id, loadImageBlob ?? EMPTY_IMAGE_LOADER)
  const formattedCreatedAt = SHOW_NOTE_DATE
    ? formatNoteDate(note.created_at, NOTE_DATE_FORMAT)
    : ''
  const hasDateRow = formattedCreatedAt.length > 0
  const hasLinkedNotes = linkedCount > 0 || isLinked
  const hasMetadataRow = hasLinkedNotes || note.is_pinned || note.tags.length > 0
  // 一覧カードではコンテキストメニューを廃止し、フォーカスビュー等 showMenuButton 指定時のみ許可する
  const canShowMenu =
    showMenuButton &&
    !isReadOnly &&
    (onEdit !== undefined ||
      onCreateLinkedNote !== undefined ||
      onCopy !== undefined ||
      onTogglePin !== undefined ||
      onDelete !== undefined)
  const shouldShowMenuButton = showMenuButton && canShowMenu

  const {
    menuState: contextMenu,
    menuRef,
    openMenuAt,
    closeMenu,
    consumeLongPressClick,
    getTriggerProps,
  } = useContextMenu<Note>({
    shouldIgnoreContextMenu: (e) =>
      shouldIgnoreNoteContextMenu({
        hasSelection:
          (window.getSelection()?.toString() ?? '').trim().length > 0,
        isAnchorTarget:
          e.target instanceof Element && e.target.closest('a') !== null,
      }),
  })

  // 閲覧専用に切り替わった場合はメニューを閉じる
  useEffect(() => {
    if (isReadOnly) {
      closeMenu()
    }
  }, [isReadOnly, closeMenu])

  const { onPointerDown: handleContextPointerDown, ...contextTriggerProps } =
    getTriggerProps(note, {
      disabled: !canShowMenu,
      disableLongPress: true,
    })

  // 一覧カード用の長押し（フォーカスビュー起動）検出
  const longPressTimerRef = useRef<number | null>(null)
  const longPressVisualTimerRef = useRef<number | null>(null)
  const longPressOriginRef = useRef<Point | null>(null)
  const didLongPressRef = useRef(false)
  const [isLongPressing, setIsLongPressing] = useState(false)
  const canLongPress = !isReadOnly && !allowTextSelection && onLongPress !== undefined

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
    if (longPressVisualTimerRef.current !== null) {
      window.clearTimeout(longPressVisualTimerRef.current)
      longPressVisualTimerRef.current = null
    }
    longPressOriginRef.current = null
    setIsLongPressing(false)
  }, [])

  useEffect(() => clearLongPress, [clearLongPress])

  const cardElement = (
    <article
      onClick={(e) => {
        if (consumeLongPressClick()) return
        if (didLongPressRef.current) {
          didLongPressRef.current = false
          return
        }
        if (hasTextSelectionWithin(window.getSelection(), e.currentTarget)) {
          return
        }
        onClick(note)
      }}
      onPointerDown={(e) => {
        const interactiveTarget =
          e.target instanceof Element ? e.target.closest('button, a') : null
        if (
          interactiveTarget !== null &&
          !interactiveTarget.hasAttribute('data-note-image-trigger')
        ) {
          return
        }
        if (canShowMenu) {
          handleContextPointerDown(e)
        }
        if (canLongPress && e.button === 0) {
          clearLongPress()
          didLongPressRef.current = false
          longPressOriginRef.current = { x: e.clientX, y: e.clientY }
          longPressVisualTimerRef.current = window.setTimeout(() => {
            longPressVisualTimerRef.current = null
            setIsLongPressing(true)
          }, LONG_PRESS_VISUAL_DELAY_MS)
          longPressTimerRef.current = window.setTimeout(() => {
            didLongPressRef.current = true
            longPressTimerRef.current = null
            if (longPressVisualTimerRef.current !== null) {
              window.clearTimeout(longPressVisualTimerRef.current)
              longPressVisualTimerRef.current = null
            }
            longPressOriginRef.current = null
            setIsLongPressing(false)
            window.getSelection()?.removeAllRanges()
            onLongPress(note)
          }, LONG_PRESS_DURATION_MS)
        }
      }}
      onPointerMove={(e) => {
        if (canShowMenu) {
          contextTriggerProps.onPointerMove(e)
        }
        const origin = longPressOriginRef.current
        if (!origin) return
        if (hasExceededMoveThreshold(origin, { x: e.clientX, y: e.clientY })) {
          clearLongPress()
        }
      }}
      onPointerUp={() => {
        if (canShowMenu) {
          contextTriggerProps.onPointerUp()
        }
        clearLongPress()
      }}
      onPointerCancel={() => {
        if (canShowMenu) {
          contextTriggerProps.onPointerCancel()
        }
        clearLongPress()
      }}
      onPointerLeave={() => {
        clearLongPress()
      }}
      onContextMenu={(e) => {
        if (canShowMenu) {
          contextTriggerProps.onContextMenu(e)
          return
        }
        // 一覧カードでは長押し時の標準コンテキストメニュー割り込みを抑止（リンク上は標準優先）
        if (
          !allowTextSelection &&
          !(e.target instanceof Element && e.target.closest('a') !== null)
        ) {
          e.preventDefault()
        }
      }}
      aria-selected={!isReadOnly ? isSelected : undefined}
      className={`group relative z-10 rounded-sm py-[11px] pr-[11px] pl-4 transition-transform duration-150 motion-reduce:transition-none ${
        allowTextSelection ? 'select-text' : 'select-none touch-callout-none'
      } ${disableHoverLift ? '' : 'cursor-pointer hover:-translate-y-0.5'}`}
    >
      {/* 文字を縮小歪みさせないための背面枠線・背景レイヤーおよび長押し時計回りインジケータ */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 transition-transform duration-150 motion-reduce:transition-none ${
          disableHoverLift ? '' : 'group-active:scale-[0.99]'
        }`}
      >
        {isLongPressing && <span className="note-long-press-ring-indicator" />}
        <div
          className={`relative h-full w-full rounded-sm border shadow-xs transition-[box-shadow,background-color,border-color] duration-150 motion-reduce:transition-none ${
            disableHoverLift ? '' : 'group-hover:shadow-md'
          } ${getNoteColorClass(note.color)} ${
            !isReadOnly && isSelected
              ? 'bg-[var(--th-selected-bg)]! shadow-md ring-2 ring-[var(--th-accent)]'
              : isLongPressing
                ? 'shadow-sm'
                : !isReadOnly && !disableHoverLift
                  ? 'group-hover:ring-2 group-hover:ring-[var(--th-accent)]/40'
                  : ''
          }`}
        />
      </div>
      {/* フォーカスビュー用メニューボタン（カード右上・角丸四角ホバー強調） */}
      {shouldShowMenuButton && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-1.5 right-1.5 z-20"
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              const rect = e.currentTarget.getBoundingClientRect()
              openMenuAt(note, rect.right, rect.bottom + 4)
            }}
            aria-label="付箋の操作メニューを開く"
            aria-haspopup="menu"
            aria-expanded={Boolean(contextMenu)}
            title="操作メニュー"
            className={`rounded-md p-1 transition-[background-color,color,transform] duration-150 active:scale-95 motion-reduce:transition-none ${
              contextMenu
                ? 'bg-black/8 text-[var(--th-text)] dark:bg-white/12'
                : 'text-[var(--th-text-muted)] hover:bg-black/8 hover:text-[var(--th-text)] dark:hover:bg-white/10'
            }`}
          >
            <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* 作成日時行（環境変数 VITE_SHOW_NOTE_DATE='true' 時のみ表示） */}
      {hasDateRow && (
        <div
          className={`px-1 ${hasMetadataRow ? 'pb-1' : 'pb-1.5'} ${
            shouldShowMenuButton ? 'pr-7' : ''
          }`}
        >
          <time
            dateTime={note.created_at}
            className="block text-[11px] font-medium text-[var(--th-text-muted)] tabular-nums"
          >
            {formattedCreatedAt}
          </time>
        </div>
      )}

      {/* メタデータ領域（連結・ピン・タグ） */}
      {hasMetadataRow && (
        <div
          className={`flex items-start justify-between gap-2 px-1 pb-2 ${
            !hasDateRow && shouldShowMenuButton ? 'pr-7' : ''
          }`}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            {hasLinkedNotes && (
              <span
                title={
                  linkedCount > 0 ? `連結付箋（+${linkedCount}件）` : '連結あり'
                }
                aria-label={
                  linkedCount > 0
                    ? `連結付箋（後続${linkedCount}件）`
                    : '連結あり'
                }
                className="mr-0.5 inline-flex shrink-0 items-center text-[var(--th-accent)]"
              >
                <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            )}
            {note.is_pinned && (
              <span
                title="ピン留め"
                aria-label="ピン留め"
                className="mr-0.5 inline-flex shrink-0 items-center"
              >
                <Pin
                  className="h-3.5 w-3.5 fill-[var(--th-warning)] text-[var(--th-warning)]"
                  aria-hidden="true"
                />
              </span>
            )}
            {note.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onTagClick?.(tag.id)
                }}
                className="rounded-full border border-[var(--th-border)] bg-[var(--th-subbar)] px-2 py-0.5 text-[11px] font-medium text-[var(--th-text)] transition-[background-color,color,border-color,transform] duration-150 hover:border-[var(--th-accent)]/40 hover:bg-[var(--th-accent-soft)] hover:text-[var(--th-accent-text)] active:scale-95 motion-reduce:transition-none"
              >
                {tag.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 本文（カード本体と一体化した高コントラスト表示 + Markdownレンダリング） */}
      {note.content && (
        <div
          className={`markdown-body line-clamp-12 px-1 py-0.5 text-[var(--th-text)] ${
            shouldShowMenuButton && !hasMetadataRow && !hasDateRow ? 'pr-6' : ''
          }`}
        >
          <MarkdownRenderer content={note.content} />
        </div>
      )}

      {/* 添付画像サムネイル（固定高さでレイアウト崩れを防止） */}
      {note.image_id && (
        <div className={note.content ? 'mt-2' : ''}>
          {hasImageError ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                retryImageLoad()
              }}
              aria-label="画像の読み込みに失敗しました。クリックして再試行"
              className="flex h-32 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-subbar)] px-3 text-center text-xs text-[var(--th-text-muted)] transition-colors hover:border-[var(--th-accent)]/50 hover:text-[var(--th-text)]"
            >
              <ImageOff className="h-5 w-5 opacity-70" aria-hidden="true" />
              <span className="font-medium">画像を読み込めません</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[var(--th-accent-text)]">
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                再試行
              </span>
            </button>
          ) : imageUrl ? (
            (() => {
              const thumbnailClass = `block h-32 w-full overflow-hidden rounded-lg border border-black/8 bg-black/5 transition-transform duration-150 motion-reduce:transition-none dark:border-white/8 dark:bg-black/20 ${
                disableHoverLift ? '' : 'group-active:scale-[0.99]'
              }`
              const thumbnailImage = (
                <img
                  src={imageUrl}
                  alt="添付画像"
                  onError={onImageError}
                  className={`h-full w-full object-cover ${
                    onImageClick
                      ? 'transition-transform duration-200 hover:scale-[1.02]'
                      : ''
                  }`}
                />
              )
              return onImageClick ? (
                <button
                  type="button"
                  data-note-image-trigger
                  onClick={(e) => {
                    e.stopPropagation()
                    if (consumeLongPressClick() || didLongPressRef.current) {
                      didLongPressRef.current = false
                      return
                    }
                    onImageClick(note.image_id!)
                  }}
                  title="クリックして画像を拡大表示"
                  aria-label="添付画像を拡大表示"
                  className={thumbnailClass}
                >
                  {thumbnailImage}
                </button>
              ) : (
                <div className={thumbnailClass}>{thumbnailImage}</div>
              )
            })()
          ) : (
            <div className="h-32 w-full animate-pulse rounded-lg bg-black/6 dark:bg-[var(--th-surface)]/6" />
          )}
        </div>
      )}
    </article>
  )

  return (
    <>
      {cardElement}
      {contextMenu && canShowMenu && (
        <ContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          menuRef={menuRef}
          onClose={closeMenu}
          ariaLabel="付箋の操作メニュー"
          className="min-w-[148px]"
        >
          {onEdit && (
            <MenuItem
              onClick={() => {
                closeMenu()
                onEdit(contextMenu.target)
              }}
              icon={
                <Pencil
                  className="h-3.5 w-3.5 text-[var(--th-text-muted)]"
                  aria-hidden="true"
                />
              }
            >
              <span>編集</span>
            </MenuItem>
          )}
          {onCreateLinkedNote && (
            <MenuItem
              onClick={() => {
                closeMenu()
                onCreateLinkedNote(contextMenu.target)
              }}
              icon={
                <Link2
                  className="h-3.5 w-3.5 text-[var(--th-text-muted)]"
                  aria-hidden="true"
                />
              }
            >
              <span>連結先作成</span>
            </MenuItem>
          )}
          {onCopy && (
            <MenuItem
              disabled={!contextMenu.target.content}
              onClick={() => {
                closeMenu()
                onCopy(contextMenu.target)
              }}
              icon={
                <Copy
                  className="h-3.5 w-3.5 text-[var(--th-text-muted)]"
                  aria-hidden="true"
                />
              }
            >
              <span>本文のコピー</span>
            </MenuItem>
          )}
          {onTogglePin && (
            <MenuItem
              variant="warning"
              onClick={() => {
                closeMenu()
                onTogglePin(contextMenu.target)
              }}
              icon={
                contextMenu.target.is_pinned ? (
                  <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                )
              }
            >
              <span>
                {contextMenu.target.is_pinned ? 'ピン解除' : 'ピン留め'}
              </span>
            </MenuItem>
          )}
          {onDelete && (
            <MenuItem
              variant="danger"
              onClick={() => {
                closeMenu()
                onDelete(contextMenu.target)
              }}
              icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              <span>削除</span>
            </MenuItem>
          )}
        </ContextMenu>
      )}
    </>
  )
}
