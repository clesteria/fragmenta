import { useEffect, useMemo, useState } from 'react'
import { BreadcrumbBar } from './components/layout/BreadcrumbBar'
import { Sidebar } from './components/layout/Sidebar'
import { MasonryGrid } from './components/masonry/MasonryGrid'
import { NoteDetailModal } from './components/modal/NoteDetailModal'
import { buildJsonExport, createMarkdownZipBlob } from './domain'
import { useNotes, useTheme } from './hooks'
import { LocalNoteRepository } from './repositories'
import type { LayoutMode } from './types'

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

function getDateStamp(): string {
  return new Date().toISOString().slice(0, 10).replace(/-/g, '')
}

type ModalState =
  | { mode: 'create' }
  | { mode: 'edit'; noteId: string }
  | null

export function App() {
  const repository = useMemo(() => new LocalNoteRepository(), [])
  const { preference, setPreference } = useTheme()
  const {
    notes,
    tags,
    chains,
    tagFacets,
    selectedTags,
    selectedTagIds,
    untaggedOnly,
    untaggedCount,
    searchQuery,
    isLoading,
    error,
    setSearchQuery,
    selectTag,
    removeTag,
    navigateBreadcrumb,
    selectUntagged,
    clearFilters,
    createNote,
    updateNote,
    deleteNote,
  } = useNotes(repository)

  useEffect(() => {
    const appTitle = import.meta.env.VITE_APP_TITLE || 'fragmenta'
    document.title = appTitle
  }, [])

  const [modalState, setModalState] = useState<ModalState>(null)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [layoutMode, setLayoutMode] = useState<LayoutMode>(() => {
    try {
      const saved = localStorage.getItem('knowledge_husen_layout_v1')
      return saved === 'single' ? 'single' : 'masonry'
    } catch {
      return 'masonry'
    }
  })

  const handleToggleLayoutMode = (mode: LayoutMode) => {
    setLayoutMode(mode)
    try {
      localStorage.setItem('knowledge_husen_layout_v1', mode)
    } catch {
      // ignore
    }
  }

  const handleExportJson = () => {
    const json = buildJsonExport(notes)
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    triggerDownload(blob, `fragmenta-notes-${getDateStamp()}.json`)
  }

  const handleExportMarkdownZip = async () => {
    const blob = await createMarkdownZipBlob(notes)
    triggerDownload(blob, `fragmenta-notes-${getDateStamp()}.zip`)
  }

  const activeNote = useMemo(() => {
    if (modalState?.mode !== 'edit') return null
    return notes.find((n) => n.id === modalState.noteId) ?? null
  }, [notes, modalState])

  const isModalOpen =
    modalState?.mode === 'create' ||
    (modalState?.mode === 'edit' && activeNote !== null)

  return (
    <div className="flex h-dvh w-screen overflow-hidden bg-[#fafafa] text-[#383a42] dark:bg-[#282c34] dark:text-[#abb2bf]">
      {/* 左サイドバー（PC: 常設ペイン / モバイル: ドロワー） */}
      <Sidebar
        totalNotesCount={notes.length}
        untaggedCount={untaggedCount}
        selectedTagIds={selectedTagIds}
        untaggedOnly={untaggedOnly}
        tagFacets={tagFacets}
        searchQuery={searchQuery}
        themePreference={preference}
        layoutMode={layoutMode}
        isCollapsed={isSidebarCollapsed}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onToggleLayoutMode={handleToggleLayoutMode}
        onThemeChange={setPreference}
        onSearchChange={setSearchQuery}
        onSelectAll={clearFilters}
        onSelectUntagged={selectUntagged}
        onSelectTag={selectTag}
        onOpenCreateModal={() => setModalState({ mode: 'create' })}
        onExportMarkdownZip={() => void handleExportMarkdownZip()}
        onExportJson={handleExportJson}
      />

      {/* 右メインエリア */}
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <BreadcrumbBar
          selectedTags={selectedTags}
          untaggedOnly={untaggedOnly}
          onNavigateBreadcrumb={navigateBreadcrumb}
          onRemoveTag={removeTag}
          onClearUntagged={clearFilters}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
          onOpenCreateModal={() => setModalState({ mode: 'create' })}
        />

        <div className="flex-1 overflow-y-auto">
          {error && (
            <div className="mx-6 mt-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-[#6e424a] dark:bg-[#3f292e] dark:text-[#e06c75]">
              {error}
            </div>
          )}

          {isLoading ? (
            <div className="px-6 py-16 text-center text-sm text-[#696c77] dark:text-[#7f848e]">
              読み込み中...
            </div>
          ) : (
            <MasonryGrid
              chains={chains}
              layoutMode={layoutMode}
              onNoteClick={(note) =>
                setModalState({ mode: 'edit', noteId: note.id })
              }
              onTagClick={selectTag}
              onTogglePin={(note) =>
                void updateNote(note.id, { is_pinned: !note.is_pinned })
              }
            />
          )}
        </div>
      </main>

      {/* 付箋作成・詳細編集モーダル */}
      {isModalOpen && (
        <NoteDetailModal
          note={modalState.mode === 'edit' ? activeNote : null}
          defaultTags={selectedTags}
          allNotes={notes}
          allTags={tags}
          onClose={() => setModalState(null)}
          onSelectNote={(note) =>
            setModalState({ mode: 'edit', noteId: note.id })
          }
          onCreateNote={createNote}
          onUpdateNote={updateNote}
          onDeleteNote={deleteNote}
        />
      )}
    </div>
  )
}

export default App
