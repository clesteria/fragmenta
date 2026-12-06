import { ImageOff, Link2, Pin, RotateCcw } from 'lucide-react'
import {
  formatNoteDate,
  resolveNoteDateFormat,
  resolveShowNoteDate,
} from '../../domain'
import { useNoteImage } from '../../hooks'
import { hasTextSelectionWithin } from '../../hooks/menuUtils'
import type { Note } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getNoteColorClass } from '../noteColors'

const SHOW_NOTE_DATE = resolveShowNoteDate(import.meta.env.VITE_SHOW_NOTE_DATE)
const NOTE_DATE_FORMAT = resolveNoteDateFormat(
  import.meta.env.VITE_NOTE_DATE_FORMAT,
)

interface NoteCardProps {
  note: Note
  onClick: (note: Note) => void
  onTagClick?: (tagId: string) => void
  loadImageBlob?: (imageId: string) => Promise<Blob | null>
  onImageClick?: (imageId: string) => void
  /** 閲覧専用モードか */
  isReadOnly?: boolean
  /** 選択状態か */
  isSelected?: boolean
  /** キーボード等の論理フォーカス中か */
  isFocused?: boolean
  /** このヘッドから連結している後続ノートの件数 */
  linkedCount?: number
  /** 非束ね表示時などに連結関係を持つ付箋であることを示すか */
  isLinked?: boolean
  /** フォーカスビュー等、ホバー時の浮き上がり移動・ポインターを抑止するか */
  disableHoverLift?: boolean
  /** 作成日時表示フラグ（省略時は環境変数 VITE_SHOW_NOTE_DATE の解決値を使用） */
  showNoteDate?: boolean
  /** 日付フォーマット（省略時は環境変数 VITE_NOTE_DATE_FORMAT の解決値を使用） */
  noteDateFormat?: string
}

const EMPTY_IMAGE_LOADER = async () => null

export function NoteCard({
  note,
  onClick,
  onTagClick,
  loadImageBlob,
  onImageClick,
  isReadOnly = false,
  isSelected = false,
  isFocused = false,
  linkedCount = 0,
  isLinked = false,
  disableHoverLift = false,
  showNoteDate,
  noteDateFormat,
}: NoteCardProps) {
  const {
    imageUrl,
    hasError: hasImageError,
    retry: retryImageLoad,
    onImageError,
  } = useNoteImage(note.image_id, loadImageBlob ?? EMPTY_IMAGE_LOADER)
  const effectiveShowNoteDate = showNoteDate ?? SHOW_NOTE_DATE
  const effectiveNoteDateFormat = noteDateFormat ?? NOTE_DATE_FORMAT
  const formattedCreatedAt = effectiveShowNoteDate
    ? formatNoteDate(note.created_at, effectiveNoteDateFormat)
    : ''
  const hasDateRow = formattedCreatedAt.length > 0
  const hasLinkedNotes = linkedCount > 0 || isLinked
  const hasMetadataRow = hasLinkedNotes || note.is_pinned || note.tags.length > 0

  return (
    <article
      onClick={(e) => {
        if (hasTextSelectionWithin(window.getSelection(), e.currentTarget)) {
          return
        }
        onClick(note)
      }}
      aria-selected={!isReadOnly ? isSelected : undefined}
      data-focused={isFocused ? 'true' : undefined}
      className={`group relative z-10 select-text rounded-sm py-[11px] pr-[11px] pl-4 transition-transform duration-150 ${
        disableHoverLift ? '' : 'cursor-pointer hover:-translate-y-0.5'
      }`}
    >
      {/* 文字を縮小歪みさせないための背面枠線・背景レイヤー */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 -z-10 transition-transform duration-150 ${
          disableHoverLift ? '' : 'group-active:scale-[0.99]'
        }`}
      >
        <div
          className={`relative h-full w-full rounded-sm border shadow-xs transition-[box-shadow,background-color,border-color] duration-150 ${
            disableHoverLift
              ? ''
              : 'group-hover:shadow-[0_10px_18px_-8px_rgba(0,0,0,0.22)] dark:group-hover:shadow-[0_10px_18px_-8px_rgba(0,0,0,0.55)]'
          } ${getNoteColorClass(note.color)} ${
            !isReadOnly && isSelected
              ? 'bg-[var(--th-selected-bg)]! shadow-md ring-2 ring-[var(--th-accent)]'
              : ''
          }`}
        />
        {isFocused && (
          <div
            aria-hidden="true"
            className="note-cursor-beam pointer-events-none absolute -inset-[2px] rounded-[4px]"
          />
        )}
      </div>

      {/* 作成日時行（環境変数 VITE_SHOW_NOTE_DATE='true' 時のみ表示） */}
      {hasDateRow && (
        <div className={`px-1 ${hasMetadataRow ? 'pb-1' : 'pb-1.5'}`}>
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
        <div className="flex items-start justify-between gap-2 px-1 pb-2">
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
                className="rounded-full border border-[var(--th-border)] bg-[var(--th-subbar)] px-2 py-0.5 text-[11px] font-medium text-[var(--th-text)] transition-[background-color,color,border-color,transform] duration-150 hover:border-[var(--th-accent)]/40 hover:bg-[var(--th-accent-soft)] hover:text-[var(--th-accent-text)] active:scale-95"
              >
                {tag.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 本文（カード本体と一体化した高コントラスト表示 + Markdownレンダリング） */}
      {note.content && (
        <div className="markdown-body line-clamp-12 px-1 py-0.5 text-[var(--th-text)]">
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
              const thumbnailClass = `block h-32 w-full overflow-hidden rounded-lg border border-black/8 bg-black/5 transition-transform duration-150 dark:border-white/8 dark:bg-black/20 ${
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
}
