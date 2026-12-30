import type { JSX } from '@solidjs/web'
import { Show } from 'solid-js'
import {
  Copy,
  Link2,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Share2,
  Trash2,
} from '@lucide/solid'
import type { Note } from '../../types'
import { KeyHintBadge } from './KeyHintBadge'

export const SUB_FAB_CLASS =
  'group relative flex h-10 w-10 items-center justify-center rounded-full border border-th-border-strong bg-th-surface text-th-text shadow-lg transition-[background-color,color,border-color,transform] duration-150 hover:bg-th-surface-hover hover:text-th-text-strong active:scale-95 disabled:cursor-not-allowed disabled:opacity-45'

const EDIT_FAB_CLASS =
  'relative mt-0.5 flex h-12 w-12 items-center justify-center rounded-full border-2 border-th-accent bg-th-surface text-th-accent-text shadow-lg transition-[background-color,box-shadow,transform] duration-150 hover:scale-105 hover:bg-th-accent-soft hover:shadow-xl active:scale-95 disabled:cursor-not-allowed disabled:opacity-45'

export const INLINE_ACTION_BTN_CLASS =
  'group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-th-border-strong bg-th-surface text-th-text shadow-sm transition-[background-color,color,border-color,transform] duration-150 hover:bg-th-surface-hover hover:text-th-text-strong active:scale-95 disabled:cursor-not-allowed disabled:opacity-45'

const INLINE_EDIT_ACTION_BTN_CLASS =
  'relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-th-accent bg-th-surface text-th-accent-text shadow-sm transition-[background-color,box-shadow,transform] duration-150 hover:bg-th-accent-soft active:scale-95 disabled:cursor-not-allowed disabled:opacity-45'

function LinkCreateIcon() {
  return (
    <span
      class="relative inline-flex h-5 w-5 items-center justify-center"
      aria-hidden="true"
    >
      <Link2 class="h-4.5 w-4.5" />
      <span class="pointer-events-none absolute -right-1 -bottom-1 inline-flex h-3 w-3 items-center justify-center">
        <Plus
          class="absolute inset-0 h-3 w-3 stroke-[7] text-th-surface transition-colors duration-150 group-hover:text-th-surface-hover"
          aria-hidden="true"
        />
        <Plus class="relative h-3 w-3 stroke-[2.75]" aria-hidden="true" />
      </span>
    </span>
  )
}

export interface SingleCardActionHints {
  share?: string
  link?: string
  copy?: string
  pin?: string
  delete?: string
  edit?: string
}

interface SingleCardActionFabsProps {
  note: Note
  layout?: 'fab' | 'inline'
  isSubmitting?: boolean
  isShareDisabled?: boolean
  shareDisabledReason?: string
  topSlot?: JSX.Element
  hints?: SingleCardActionHints
  onBeforeAction?: () => void
  onShareNote?: (note: Note) => void
  onCreateLinkedNote?: (note: Note) => void
  onCopyNote?: (note: Note) => void
  onTogglePin?: () => void
  onRequestDelete?: () => void
  onEditNote?: (note: Note) => void
}

/**
 * 単体付箋向けの操作ボタン群（先頭スロット＋連結先作成・本文コピー・ピン留め／解除・削除・編集）を描画する。
 * `layout="inline"` ではカード直下の横並びバー向けに全ボタンを同一サイズで描画する。
 */
export function SingleCardActionFabs(props: SingleCardActionFabsProps) {
  const isInline = () => props.layout === 'inline'
  const subBtnClass = () =>
    isInline() ? INLINE_ACTION_BTN_CLASS : SUB_FAB_CLASS
  const editBtnClass = () =>
    isInline() ? INLINE_EDIT_ACTION_BTN_CLASS : EDIT_FAB_CLASS
  const editIconClass = () => (isInline() ? 'h-4 w-4' : 'h-5 w-5')
  const isSubmitting = () => props.isSubmitting ?? false
  const isShareDisabled = () => props.isShareDisabled ?? false
  const shareDisabledReason = () =>
    props.shareDisabledReason ?? 'Cannot share with unsynced changes'

  const shareTitle = () =>
    isShareDisabled()
      ? shareDisabledReason()
      : props.hints?.share
        ? `Copy share link (${props.hints.share})`
        : 'Copy share link'
  const linkTitle = () =>
    props.hints?.link
      ? `Create linked card (${props.hints.link})`
      : 'Create linked card'
  const copyTitle = () =>
    props.hints?.copy ? `Copy body (${props.hints.copy})` : 'Copy body'
  const pinLabel = () => (props.note.is_pinned ? 'Unpin card' : 'Pin card')
  const pinTitle = () =>
    props.hints?.pin ? `${pinLabel()} (${props.hints.pin})` : pinLabel()
  const deleteTitle = () =>
    props.hints?.delete ? `Delete (${props.hints.delete})` : 'Delete'
  const editTitle = () =>
    props.hints?.edit
      ? `Edit selected card (${props.hints.edit})`
      : 'Edit this card'

  return (
    <>
      {props.topSlot}

      <Show when={props.onShareNote}>
        <button
          type="button"
          disabled={isSubmitting() || isShareDisabled()}
          onClick={() => {
            if (isShareDisabled()) return
            props.onBeforeAction?.()
            props.onShareNote?.(props.note)
          }}
          title={shareTitle()}
          aria-label="Copy share link"
          class={subBtnClass()}
        >
          <Share2 class="h-4 w-4" aria-hidden="true" />
          <Show when={!isShareDisabled() && props.hints?.share}>
            <KeyHintBadge label={props.hints!.share} />
          </Show>
        </button>
      </Show>

      <Show when={props.onCreateLinkedNote}>
        <button
          type="button"
          disabled={isSubmitting()}
          onClick={() => {
            props.onBeforeAction?.()
            props.onCreateLinkedNote?.(props.note)
          }}
          title={linkTitle()}
          aria-label="Create chained card"
          class={subBtnClass()}
        >
          <LinkCreateIcon />
          <Show when={props.hints?.link}>
            <KeyHintBadge label={props.hints!.link} />
          </Show>
        </button>
      </Show>

      <Show when={props.onCopyNote}>
        <button
          type="button"
          disabled={isSubmitting() || !props.note.content}
          onClick={() => {
            if (!props.note.content) return
            props.onBeforeAction?.()
            props.onCopyNote?.(props.note)
          }}
          title={copyTitle()}
          aria-label="Copy card content"
          class={subBtnClass()}
        >
          <Copy class="h-4 w-4" aria-hidden="true" />
          <Show when={props.hints?.copy}>
            <KeyHintBadge label={props.hints!.copy} />
          </Show>
        </button>
      </Show>

      <Show when={props.onTogglePin}>
        <button
          type="button"
          disabled={isSubmitting()}
          onClick={() => {
            props.onBeforeAction?.()
            props.onTogglePin?.()
          }}
          title={pinTitle()}
          aria-label={pinLabel()}
          class={subBtnClass()}
        >
          {props.note.is_pinned ? (
            <PinOff class="h-4 w-4" aria-hidden="true" />
          ) : (
            <Pin class="h-4 w-4" aria-hidden="true" />
          )}
          <Show when={props.hints?.pin}>
            <KeyHintBadge label={props.hints!.pin} />
          </Show>
        </button>
      </Show>

      <Show when={props.onRequestDelete}>
        <button
          type="button"
          disabled={isSubmitting()}
          onClick={() => {
            props.onBeforeAction?.()
            props.onRequestDelete?.()
          }}
          title={deleteTitle()}
          aria-label="Delete card"
          class={[
            subBtnClass(),
            'text-th-danger! hover:border-th-danger hover:bg-th-danger-soft!',
          ]}
        >
          <Trash2 class="h-4 w-4" aria-hidden="true" />
          <Show when={props.hints?.delete}>
            <KeyHintBadge label={props.hints!.delete} />
          </Show>
        </button>
      </Show>

      <Show when={props.onEditNote}>
        <button
          type="button"
          disabled={isSubmitting()}
          onClick={() => {
            props.onBeforeAction?.()
            props.onEditNote?.(props.note)
          }}
          title={editTitle()}
          aria-label="Edit card"
          class={editBtnClass()}
        >
          <Pencil
            class={editIconClass()}
            stroke-width={2.25}
            aria-hidden="true"
          />
          <Show when={props.hints?.edit}>
            <KeyHintBadge label={props.hints!.edit} />
          </Show>
        </button>
      </Show>
    </>
  )
}
