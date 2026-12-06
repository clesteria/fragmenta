import type { ReactNode } from 'react'
import {
  Copy,
  Link2,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react'
import type { Note } from '../../types'
import { KeyHintBadge } from './KeyHintBadge'

export const SUB_FAB_CLASS =
  'group relative flex h-10 w-10 items-center justify-center rounded-full border border-th-border-strong bg-th-surface text-th-text shadow-lg transition-[background-color,color,border-color,transform] duration-150 hover:bg-th-surface-hover hover:text-th-text-strong active:scale-95 disabled:cursor-not-allowed disabled:opacity-45'

export const EDIT_FAB_CLASS =
  'relative mt-0.5 flex h-12 w-12 items-center justify-center rounded-full border-2 border-th-accent bg-th-surface text-th-accent-text shadow-lg transition-[background-color,box-shadow,transform] duration-150 hover:scale-105 hover:bg-th-accent-soft hover:shadow-xl active:scale-95 disabled:cursor-not-allowed disabled:opacity-45'

export function LinkCreateIcon() {
  return (
    <span
      className="relative inline-flex h-5 w-5 items-center justify-center"
      aria-hidden="true"
    >
      <Link2 className="h-4.5 w-4.5" />
      <span className="pointer-events-none absolute -right-1 -bottom-1 inline-flex h-3 w-3 items-center justify-center">
        <Plus
          className="absolute inset-0 h-3 w-3 stroke-[7] text-th-surface transition-colors duration-150 group-hover:text-th-surface-hover"
          aria-hidden="true"
        />
        <Plus className="relative h-3 w-3 stroke-[2.75]" aria-hidden="true" />
      </span>
    </span>
  )
}

export interface SingleNoteActionHints {
  share?: string
  link?: string
  copy?: string
  pin?: string
  delete?: string
  edit?: string
}

interface SingleNoteActionFabsProps {
  note: Note
  isSubmitting?: boolean
  isShareDisabled?: boolean
  shareDisabledReason?: string
  topSlot?: ReactNode
  hints?: SingleNoteActionHints
  onBeforeAction?: () => void
  onShareNote?: (note: Note) => void
  onCreateLinkedNote?: (note: Note) => void
  onCopyNote?: (note: Note) => void
  onTogglePin?: () => void
  onRequestDelete?: () => void
  onEditNote?: (note: Note) => void
}

/**
 * 単体付箋向けの右下 FAB 群（先頭スロット＋連結先作成・本文コピー・ピン留め／解除・削除・編集）を描画する。
 */
export function SingleNoteActionFabs({
  note,
  isSubmitting = false,
  isShareDisabled = false,
  shareDisabledReason = '未同期の変更があるため共有できません',
  topSlot,
  hints,
  onBeforeAction,
  onShareNote,
  onCreateLinkedNote,
  onCopyNote,
  onTogglePin,
  onRequestDelete,
  onEditNote,
}: SingleNoteActionFabsProps) {
  const shareTitle = isShareDisabled
    ? shareDisabledReason
    : hints?.share
      ? `共有リンクをコピー (${hints.share})`
      : '共有リンクをコピー'
  const linkTitle = hints?.link ? `連結先作成 (${hints.link})` : '連結先作成'
  const copyTitle = hints?.copy
    ? `本文をコピー (${hints.copy})`
    : '本文をコピー'
  const pinLabel = note.is_pinned ? 'ピン解除' : 'ピン留め'
  const pinTitle = hints?.pin ? `${pinLabel} (${hints.pin})` : pinLabel
  const deleteTitle = hints?.delete ? `削除 (${hints.delete})` : '削除'
  const editTitle = hints?.edit
    ? `選択中の付箋を編集 (${hints.edit})`
    : 'この付箋を編集'

  return (
    <>
      {topSlot}

      {onShareNote && (
        <button
          type="button"
          disabled={isSubmitting || isShareDisabled}
          onClick={() => {
            if (isShareDisabled) return
            onBeforeAction?.()
            onShareNote(note)
          }}
          title={shareTitle}
          aria-label="共有リンクをコピー"
          className={SUB_FAB_CLASS}
        >
          <Share2 className="h-4 w-4" aria-hidden="true" />
          {!isShareDisabled && hints?.share && (
            <KeyHintBadge label={hints.share} />
          )}
        </button>
      )}

      {onCreateLinkedNote && (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            onBeforeAction?.()
            onCreateLinkedNote(note)
          }}
          title={linkTitle}
          aria-label="連結先作成"
          className={SUB_FAB_CLASS}
        >
          <LinkCreateIcon />
          {hints?.link && <KeyHintBadge label={hints.link} />}
        </button>
      )}

      {onCopyNote && (
        <button
          type="button"
          disabled={isSubmitting || !note.content}
          onClick={() => {
            if (!note.content) return
            onBeforeAction?.()
            onCopyNote(note)
          }}
          title={copyTitle}
          aria-label="本文をコピー"
          className={SUB_FAB_CLASS}
        >
          <Copy className="h-4 w-4" aria-hidden="true" />
          {hints?.copy && <KeyHintBadge label={hints.copy} />}
        </button>
      )}

      {onTogglePin && (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            onBeforeAction?.()
            onTogglePin()
          }}
          title={pinTitle}
          aria-label={pinLabel}
          className={`${SUB_FAB_CLASS} text-th-warning!`}
        >
          {note.is_pinned ? (
            <PinOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Pin className="h-4 w-4" aria-hidden="true" />
          )}
          {hints?.pin && <KeyHintBadge label={hints.pin} />}
        </button>
      )}

      {onRequestDelete && (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            onBeforeAction?.()
            onRequestDelete()
          }}
          title={deleteTitle}
          aria-label="削除"
          className={`${SUB_FAB_CLASS} text-th-danger! hover:border-th-danger hover:bg-th-danger-soft!`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {hints?.delete && <KeyHintBadge label={hints.delete} />}
        </button>
      )}

      {onEditNote && (
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => {
            onBeforeAction?.()
            onEditNote(note)
          }}
          title={editTitle}
          aria-label="この付箋を編集"
          className={EDIT_FAB_CLASS}
        >
          <Pencil className="h-5 w-5" strokeWidth={2.25} aria-hidden="true" />
          {hints?.edit && <KeyHintBadge label={hints.edit} />}
        </button>
      )}
    </>
  )
}
