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
      try {
        const state = useModalState()

        expect(state.modalState()).toBeNull()
        expect(state.isPublicAuthOpen()).toBe(false)
        expect(state.isAboutModalOpen()).toBe(false)
        expect(state.isDisclaimerModalOpen()).toBe(false)
        expect(state.deckModalState()).toBeNull()
        expect(state.isSortModalOpen()).toBe(false)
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

        state.handleCloseModalState()
        expect(state.modalState()).toBeNull()

        state.handleSelectEditNote(note)
        expect(state.modalState()).toEqual({ mode: 'edit', noteId: 'note-1' })

        state.handleStartCreateLinkedNote(note)
        expect(state.modalState()).toEqual({ mode: 'create', parentNote: note })

        state.handleCloseModalState()
        expect(state.modalState()).toBeNull()

        state.handleOpenLightbox('img-1')
        expect(state.lightboxImageId()).toBe('img-1')
      } finally {
        dispose()
      }
    })
  })

  it('フォーカスビューから編集・連結作成を開いて閉じると元のフォーカスへ復帰する', () => {
    createRoot((dispose) => {
      try {
        const state = useModalState()
        const noteA = createNote('note-a')
        const noteB = createNote('note-b')

        // フォーカス -> 編集 -> クローズで復帰
        state.handleSelectFocusNote(noteA)
        state.handleSelectEditNote(noteA)
        expect(state.modalState()).toEqual({
          mode: 'edit',
          noteId: 'note-a',
          returnFocusNoteId: 'note-a',
        })
        state.handleCloseModalState((id) => id === 'note-a')
        expect(state.modalState()).toEqual({ mode: 'focus', noteId: 'note-a' })

        // フォーカス -> 連結作成 -> クローズで復帰
        state.handleStartCreateLinkedNote(noteA)
        expect(state.modalState()).toEqual({
          mode: 'create',
          parentNote: noteA,
          returnFocusNoteId: 'note-a',
        })
        state.handleCloseModalState((id) => id === 'note-a')
        expect(state.modalState()).toEqual({ mode: 'focus', noteId: 'note-a' })

        // フォーカス -> 編集 -> 別カード編集切替でも最初の returnFocusNoteId を引き継ぐ
        state.handleSelectEditNote(noteA)
        state.handleSelectEditNote(noteB)
        expect(state.modalState()).toEqual({
          mode: 'edit',
          noteId: 'note-b',
          returnFocusNoteId: 'note-a',
        })
        state.handleCloseModalState((id) => id === 'note-a' || id === 'note-b')
        expect(state.modalState()).toEqual({ mode: 'focus', noteId: 'note-a' })

        // 戻り先カードが存在しない場合は null へフォールバック
        state.handleSelectEditNote(noteA)
        state.handleCloseModalState(() => false)
        expect(state.modalState()).toBeNull()
      } finally {
        dispose()
      }
    })
  })

  it('通常遷移の編集・連結作成は returnFocusNoteId を持たず null へ閉じる', () => {
    createRoot((dispose) => {
      try {
        const state = useModalState()
        const noteA = createNote('note-a')
        const noteB = createNote('note-b')

        state.handleSelectEditNote(noteA)
        expect(state.modalState()).toEqual({ mode: 'edit', noteId: 'note-a' })
        state.handleSelectEditNote(noteB)
        expect(state.modalState()).toEqual({ mode: 'edit', noteId: 'note-b' })
        state.handleCloseModalState(() => true)
        expect(state.modalState()).toBeNull()

        state.handleStartCreateLinkedNote(noteA)
        expect(state.modalState()).toEqual({
          mode: 'create',
          parentNote: noteA,
        })
        state.handleCloseModalState(() => true)
        expect(state.modalState()).toBeNull()
      } finally {
        dispose()
      }
    })
  })
})
