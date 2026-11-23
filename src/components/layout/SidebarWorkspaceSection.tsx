import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Settings } from 'lucide-react'
import type { WorkspaceMeta } from '../../types'
import { WorkspaceIcon } from '../workspaceIcons'

interface SidebarWorkspaceSectionProps {
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  pendingWorkspaceIds?: string[]
  isReadOnly: boolean
  onSelectWorkspace: (id: string) => void
  onOpenWorkspaceModal: () => void
  onCloseMobile?: () => void
}

/**
 * サイドバーヘッダーに統合されたワークスペース切り替え・管理ドロップダウン。
 */
export function SidebarWorkspaceSection({
  workspaces,
  activeWorkspaceId,
  pendingWorkspaceIds = [],
  isReadOnly,
  onSelectWorkspace,
  onOpenWorkspaceModal,
  onCloseMobile,
}: SidebarWorkspaceSectionProps) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const activeWorkspace =
    workspaces.find((ws) => ws.id === activeWorkspaceId) ?? workspaces[0]
  const pendingSet = new Set(pendingWorkspaceIds)
  const hasOtherPending = pendingWorkspaceIds.some(
    (id) => id !== activeWorkspaceId,
  )

  useEffect(() => {
    if (!isOpen) return

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  return (
    <div ref={containerRef} className="relative min-w-0 flex-1">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label="ワークスペースを切り替え"
        className="flex w-full min-w-0 items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/6"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#c18401] text-white shadow-xs dark:bg-[#e5c07b] dark:text-[#21252b]">
          <WorkspaceIcon icon={activeWorkspace?.icon} className="h-4.5 w-4.5" />
        </div>
        <span className="min-w-0 flex-1 truncate text-sm font-bold tracking-tight text-[#383a42] dark:text-[#d7dae0]">
          {activeWorkspace?.name ?? 'ワークスペース'}
        </span>
        {hasOtherPending && (
          <span
            title="他のワークスペースに未同期の変更があります"
            aria-label="他のワークスペースに未同期の変更があります"
            className="h-2 w-2 shrink-0 rounded-full bg-[#c18401] dark:bg-[#e5c07b]"
          />
        )}
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-[#696c77] transition-transform duration-150 dark:text-[#9da5b4] ${
            isOpen ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="ワークスペース一覧"
          className="absolute top-full left-0 z-30 mt-1.5 w-60 max-w-[calc(100vw-2rem)] rounded-xl border border-[#dbdbdc] bg-white p-1.5 shadow-lg dark:border-[#3e4451] dark:bg-[#282c34]"
        >
          <div className="max-h-60 space-y-0.5 overflow-y-auto">
            {workspaces.map((ws) => {
              const isSelected = ws.id === activeWorkspaceId
              const isPending = pendingSet.has(ws.id)
              return (
                <button
                  key={ws.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => {
                    onSelectWorkspace(ws.id)
                    setIsOpen(false)
                    onCloseMobile?.()
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-[#e2e8f8] font-semibold text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                      : 'text-[#383a42] hover:bg-black/5 dark:text-[#abb2bf] dark:hover:bg-white/6'
                  }`}
                >
                  <WorkspaceIcon
                    icon={ws.icon}
                    className="h-3.5 w-3.5 shrink-0 opacity-75"
                  />
                  <span className="min-w-0 flex-1 truncate">{ws.name}</span>
                  {isPending && (
                    <span
                      title="未同期の変更あり"
                      aria-label="未同期の変更あり"
                      className="h-2 w-2 shrink-0 rounded-full bg-[#c18401] dark:bg-[#e5c07b]"
                    />
                  )}
                  {isSelected && (
                    <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  )}
                </button>
              )
            })}
          </div>

          {!isReadOnly && (
            <>
              <div className="my-1 border-t border-[#e5e5e6] dark:border-[#3e4451]" />
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsOpen(false)
                  onOpenWorkspaceModal()
                  onCloseMobile?.()
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-[#696c77] transition-colors hover:bg-black/5 hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:bg-white/6 dark:hover:text-[#d7dae0]"
              >
                <Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>ワークスペース管理</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
