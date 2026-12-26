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
    () => ({
      permalink: pendingPermalink(),
      isLoadingWorkspaces: options.isLoadingWorkspaces(),
      workspaceError: options.workspaceError(),
      workspaces: options.workspaces(),
      activeWorkspaceId: options.activeWorkspaceId(),
      isLoading: options.isLoading(),
      isCurrentRepositoryLoaded: options.isCurrentRepositoryLoaded(),
      notes: options.notes(),
    }),
    ({
      permalink,
      isLoadingWorkspaces,
      workspaceError,
      workspaces,
      activeWorkspaceId,
      isLoading,
      isCurrentRepositoryLoaded,
      notes,
    }) => {
      if (!permalink) return
      if (isLoadingWorkspaces) return

      const clearUrlQuery = () => {
        const cleaned = stripNotePermalinkSearch(window.location.href)
        if (cleaned) {
          window.history.replaceState(null, '', cleaned)
        }
      }

      if (options.allowWorkspacePermalinkParam()) {
        if (
          workspaceError ||
          !permalink.workspaceId ||
          workspaces.every((ws) => ws.id !== permalink.workspaceId)
        ) {
          clearUrlQuery()
          options.showToast(
            'Workspace for the specified share link was not found',
            'warning',
          )
          setPendingPermalink(null)
          return
        }

        if (activeWorkspaceId !== permalink.workspaceId) {
          options.selectWorkspace(permalink.workspaceId)
          return
        }
      } else if (workspaceError || !permalink.noteId) {
        clearUrlQuery()
        options.showToast(
          'Card for the specified share link was not found',
          'warning',
        )
        setPendingPermalink(null)
        return
      }

      if (isLoading || !isCurrentRepositoryLoaded) return

      const targetNote = notes.find((n) => n.id === permalink.noteId)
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
