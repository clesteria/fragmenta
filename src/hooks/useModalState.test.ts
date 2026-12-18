import { createRoot } from 'solid-js'
import { describe, expect, it } from 'vitest'
import type { Note } from '../types'
import { useModalState } from './useModalState'

function createNote(id: string): Note {
  return {
    id,
    user_id: 'user-1',
    content: `content-${id}`,
    tags: [],
    next_note_ids: [],
    color: 'default',
    is_pinned: false,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  }
}

describe('useModalState', () => {
  it('初期状態とモーダル操作ハンドラが期待通りに動作する', () => {
    createRoot((dispose) => {
      const state = useModalState()

      expect(state.modalState()).toBeNull()
      expect(state.isPublicAuthOpen()).toBe(false)
      expect(state.isAboutModalOpen()).toBe(false)
      expect(state.isDisclaimerModalOpen()).toBe(false)
      expect(state.deckModalState()).toBeNull()
      expect(state.sortModalGroup()).toBeNull()
      expect(state.lightboxImageId()).toBeNull()
      expect(state.isWorkspaceModalOpen()).toBe(false)
      expect(state.workspaceModalInitialEditId()).toBeNull()
      expect(state.pendingWorkspaceMenuAction()).toBeNull()
      expect(state.isConfirmingDiscard()).toBe(false)
      expect(state.isSidebarCollapsed()).toBe(false)
      expect(state.isMobileSidebarOpen()).toBe(false)
      expect(state.isShortcutHelpOpen()).toBe(false)

      const note = createNote('note-1')
      state.handleSelectFocusNote(note)
      expect(state.modalState()).toEqual({ mode: 'focus', noteId: 'note-1' })

      state.handleSelectEditNote(note)
      expect(state.modalState()).toEqual({ mode: 'edit', noteId: 'note-1' })

      state.handleStartCreateLinkedNote(note)
      expect(state.modalState()).toEqual({ mode: 'create', parentNote: note })

      state.handleCloseModalState()
      expect(state.modalState()).toBeNull()

      state.handleOpenLightbox('img-1')
      expect(state.lightboxImageId()).toBe('img-1')

      dispose()
    })
  })
})
