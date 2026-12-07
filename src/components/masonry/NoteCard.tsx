import { For, Show } from 'solid-js'
import { ImageOff, Link2, Pin, RotateCcw } from 'lucide-solid'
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
  isReadOnly?: boolean
  isSelected?: boolean
  isFocused?: boolean
  linkedCount?: number
  isLinked?: boolean
  disableHoverLift?: boolean
  showNoteDate?: boolean
  noteDateFormat?: string
}

const EMPTY_IMAGE_LOADER = async () => null

export function NoteCard(props: NoteCardProps) {
  const {
    imageUrl,
    hasError: hasImageError,
    retry: retryImageLoad,
    onImageError,
  } = useNoteImage(
    () => props.note.image_id,
    props.loadImageBlob ?? EMPTY_IMAGE_LOADER,
  )

  const isReadOnly = () => props.isReadOnly ?? false
  const isSelected = () => props.isSelected ?? false
  const isFocused = () => props.isFocused ?? false
  const linkedCount = () => props.linkedCount ?? 0
  const isLinked = () => props.isLinked ?? false
  const disableHoverLift = () => props.disableHoverLift ?? false

  const effectiveShowNoteDate = () => props.showNoteDate ?? SHOW_NOTE_DATE
  const effectiveNoteDateFormat = () => props.noteDateFormat ?? NOTE_DATE_FORMAT
  const formattedCreatedAt = () =>
    effectiveShowNoteDate()
      ? formatNoteDate(props.note.created_at, effectiveNoteDateFormat())
      : ''
  const hasDateRow = () => formattedCreatedAt().length > 0
  const hasLinkedNotes = () => linkedCount() > 0 || isLinked()
  const hasMetadataRow = () =>
    hasLinkedNotes() || props.note.is_pinned || props.note.tags.length > 0

  return (
    <article
      onClick={(e) => {
        if (hasTextSelectionWithin(window.getSelection(), e.currentTarget)) {
          return
        }
        props.onClick(props.note)
      }}
      aria-selected={!isReadOnly() ? isSelected() : undefined}
      data-focused={isFocused() ? 'true' : undefined}
      class={`group relative z-10 select-text rounded-sm py-[11px] pr-[11px] pl-4 transition-transform duration-150 ${
        disableHoverLift() ? '' : 'cursor-pointer hover:-translate-y-0.5'
      }`}
    >
      {/* 文字を縮小歪みさせないための背面枠線・背景レイヤー */}
      <div
        aria-hidden="true"
        class={`pointer-events-none absolute inset-0 -z-10 transition-transform duration-150 ${
          disableHoverLift() ? '' : 'group-active:scale-[0.99]'
        }`}
      >
        <div
          class={`relative h-full w-full rounded-sm border shadow-xs transition-[box-shadow,background-color,border-color] duration-150 ${
            disableHoverLift()
              ? ''
              : 'group-hover:shadow-[0_10px_18px_-8px_rgba(0,0,0,0.22)] dark:group-hover:shadow-[0_10px_18px_-8px_rgba(0,0,0,0.55)]'
          } ${getNoteColorClass(props.note.color)} ${
            !isReadOnly() && isSelected()
              ? 'bg-th-selected-bg! shadow-md ring-2 ring-th-accent'
              : ''
          }`}
        />
        <Show when={isFocused()}>
          <div
            aria-hidden="true"
            class="note-cursor-beam pointer-events-none absolute -inset-[2px] rounded-[4px]"
          />
        </Show>
      </div>

      {/* 作成日時行 */}
      <Show when={hasDateRow()}>
        <div class={`px-1 ${hasMetadataRow() ? 'pb-1' : 'pb-1.5'}`}>
          <time
            dateTime={props.note.created_at}
            class="block text-2xs font-medium text-th-text-muted tabular-nums"
          >
            {formattedCreatedAt()}
          </time>
        </div>
      </Show>

      {/* メタデータ領域（連結・ピン・タグ） */}
      <Show when={hasMetadataRow()}>
        <div class="flex items-start justify-between gap-2 px-1 pb-2">
          <div class="flex min-w-0 flex-wrap items-center gap-1">
            <Show when={hasLinkedNotes()}>
              <span
                title={
                  linkedCount() > 0
                    ? `連結付箋（+${linkedCount()}件）`
                    : '連結あり'
                }
                aria-label={
                  linkedCount() > 0
                    ? `連結付箋（後続${linkedCount()}件）`
                    : '連結あり'
                }
                class="mr-0.5 inline-flex shrink-0 items-center text-th-accent"
              >
                <Link2 class="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </Show>
            <Show when={props.note.is_pinned}>
              <span
                title="ピン留め"
                aria-label="ピン留め"
                class="mr-0.5 inline-flex shrink-0 items-center"
              >
                <Pin
                  class="h-3.5 w-3.5 fill-th-warning text-th-warning"
                  aria-hidden="true"
                />
              </span>
            </Show>
            <For each={props.note.tags}>
              {(tag) => (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    props.onTagClick?.(tag.id)
                  }}
                  class="rounded-full border border-th-border bg-th-subbar px-2 py-0.5 text-2xs font-medium text-th-text transition-[background-color,color,border-color,transform] duration-150 hover:border-th-accent/40 hover:bg-th-accent-soft hover:text-th-accent-text active:scale-95"
                >
                  {tag.name}
                </button>
              )}
            </For>
          </div>
          <Show when={linkedCount() > 0}>
            <span class="shrink-0 pt-0.5 text-2xs font-medium text-th-text-muted tabular-nums">
              +{linkedCount()}
            </span>
          </Show>
        </div>
      </Show>

      {/* 本文（Markdown 描画） */}
      <div class="note-markdown min-w-0 px-1 text-13 leading-relaxed break-words text-th-text-strong">
        <MarkdownRenderer content={props.note.content} />
      </div>

      {/* 添付画像サムネイル */}
      <Show when={props.note.image_id}>
        <div class={props.note.content ? 'mt-2' : ''}>
          <Show
            when={!hasImageError()}
            fallback={
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  retryImageLoad()
                }}
                aria-label="画像の読み込みに失敗しました。クリックして再試行"
                class="flex h-32 w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-th-border bg-th-subbar px-3 text-center text-xs text-th-text-muted transition-colors hover:border-th-accent/50 hover:text-th-text"
              >
                <ImageOff class="h-5 w-5 opacity-70" aria-hidden="true" />
                <span class="font-medium">画像を読み込めません</span>
                <span class="inline-flex items-center gap-1 text-2xs text-th-accent-text">
                  <RotateCcw class="h-3 w-3" aria-hidden="true" />
                  再試行
                </span>
              </button>
            }
          >
            <Show
              when={imageUrl()}
              fallback={
                <div class="h-32 w-full animate-pulse rounded-lg bg-black/6 dark:bg-th-surface/6" />
              }
            >
              {(url) => {
                const thumbnailClass = () =>
                  `block h-32 w-full overflow-hidden rounded-lg border border-black/8 bg-black/5 transition-transform duration-150 dark:border-white/8 dark:bg-black/20 ${
                    disableHoverLift() ? '' : 'group-active:scale-[0.99]'
                  }`
                const thumbnailImg = (
                  <img
                    src={url()}
                    alt="添付画像"
                    onError={onImageError}
                    class={`h-full w-full object-cover ${
                      props.onImageClick
                        ? 'transition-transform duration-200 hover:scale-[1.02]'
                        : ''
                    }`}
                  />
                )
                return (
                  <Show
                    when={props.onImageClick}
                    fallback={<div class={thumbnailClass()}>{thumbnailImg}</div>}
                  >
                    <button
                      type="button"
                      data-note-image-trigger
                      onClick={(e) => {
                        e.stopPropagation()
                        if (props.note.image_id) {
                          props.onImageClick?.(props.note.image_id)
                        }
                      }}
                      title="クリックして画像を拡大表示"
                      aria-label="添付画像を拡大表示"
                      class={thumbnailClass()}
                    >
                      {thumbnailImg}
                    </button>
                  </Show>
                )
              }}
            </Show>
          </Show>
        </div>
      </Show>
    </article>
  )
}
