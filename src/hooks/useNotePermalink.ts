import { createEffect, createSignal, type Accessor } from 'solid-js'
import {
  buildNotePermalinkUrl,
  hasNotePermalinkParams,
  parseNotePermalinkSearch,
  stripNotePermalinkSearch,
  type NotePermalinkParams,
} from '../domain'
import type { Note, WorkspaceMeta } from '../types'
import type { ToastVariant } from './notificationUtils'

export interface UseNotePermalinkOptions {
  shareLinkEnabled: boolean
  workspacesEnabled: boolean
  canUseShareLink: Accessor<boolean>
  allowWorkspacePermalinkParam: Accessor<boolean>
  hasPendingChanges: Accessor<boolean>
  isLoadingWorkspaces: Accessor<boolean>
  workspaceError: Accessor<unknown>
  workspaces: Accessor<WorkspaceMeta[]>
  activeWorkspaceId: Accessor<string>
  selectWorkspace: (workspaceId: string) => void
  isLoading: Accessor<boolean>
  isCurrentRepositoryLoaded: Accessor<boolean>
  notes: Accessor<Note[]>
  onFocusNote: (noteId: string) => void
  showToast: (message: string, variant?: ToastVariant) => void
}

/**
 * URL クエリからのパーマリンク復元遷移と、カードの共有リンクコピーを管理するフック。
 */
export function useNotePermalink(options: UseNotePermalinkOptions) {
  const [pendingPermalink, setPendingPermalink] =
    createSignal<NotePermalinkParams | null>(
      (() => {
        if (
          !options.shareLinkEnabled ||
          !hasNotePermalinkParams(window.location.search, {
            workspacesEnabled: options.workspacesEnabled,
          })
        ) {
          return null
        }
        return (
          parseNotePermalinkSearch(window.location.search, {
            workspacesEnabled: options.workspacesEnabled,
          }) ?? {
            workspaceId: '',
            noteId: '',
          }
        )
      })(),
    )

  const handleShareNote = async (target: Note) => {
    if (!options.canUseShareLink() || options.hasPendingChanges()) return
    const allowWorkspaceParam = options.allowWorkspacePermalinkParam()
    const url = buildNotePermalinkUrl(
      window.location.href,
      {
        workspaceId: allowWorkspaceParam
          ? options.activeWorkspaceId()
          : undefined,
        noteId: target.id,
      },
      { workspacesEnabled: allowWorkspaceParam },
    )
    try {
      await navigator.clipboard.writeText(url)
      options.showToast('Share link copied')
    } catch {
      options.showToast('Failed to copy share link', 'error')
    }
  }

  createEffect(
    () => {
      const permalink = pendingPermalink()
      if (!permalink) return null
      const isLoadingWorkspaces = options.isLoadingWorkspaces()
      if (isLoadingWorkspaces) return null
      const allowWorkspacePermalink = options.allowWorkspacePermalinkParam()
      const workspaceError = options.workspaceError()
      if (allowWorkspacePermalink) {
        const workspaces = options.workspaces()
        const activeWorkspaceId = options.activeWorkspaceId()
        if (
          workspaceError ||
          !permalink.workspaceId ||
          workspaces.every((ws) => ws.id !== permalink.workspaceId)
        ) {
          return {
            kind: 'missingWorkspace' as const,
            permalink,
          }
        }
        if (activeWorkspaceId !== permalink.workspaceId) {
          return {
            kind: 'selectWorkspace' as const,
            workspaceId: permalink.workspaceId,
          }
        }
      } else if (workspaceError || !permalink.noteId) {
        return {
          kind: 'missingCard' as const,
          permalink,
        }
      }

      if (options.isLoading() || !options.isCurrentRepositoryLoaded()) {
        return null
      }
      return {
        kind: 'resolve' as const,
        permalink,
        notes: options.notes(),
      }
    },
    (action) => {
      if (!action) return

      const clearUrlQuery = () => {
        const cleaned = stripNotePermalinkSearch(window.location.href)
        if (cleaned) {
          window.history.replaceState(null, '', cleaned)
        }
      }

      if (action.kind === 'missingWorkspace') {
        clearUrlQuery()
        options.showToast(
          'Workspace for the specified share link was not found',
          'warning',
        )
        setPendingPermalink(null)
        return
      }

      if (action.kind === 'selectWorkspace') {
        options.selectWorkspace(action.workspaceId)
        return
      }

      if (action.kind === 'missingCard') {
        clearUrlQuery()
        options.showToast(
          'Card for the specified share link was not found',
          'warning',
        )
        setPendingPermalink(null)
        return
      }

      const targetNote = action.notes.find(
        (n) => n.id === action.permalink.noteId,
      )
      if (targetNote) {
        options.onFocusNote(targetNote.id)
      } else {
        options.showToast(
          'Card for the specified share link was not found',
          'warning',
        )
      }
      clearUrlQuery()
      setPendingPermalink(null)
    },
  )

  return {
    pendingPermalink,
    handleShareNote,
  }
}
