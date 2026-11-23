import { Settings } from 'lucide-react'
import type { WorkspaceMeta } from '../../types'

interface SidebarWorkspaceSectionProps {
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  isReadOnly: boolean
  onSelectWorkspace: (id: string) => void
  onOpenWorkspaceModal: () => void
  onCloseMobile?: () => void
}

/**
 * サイドバー上部のワークスペース切り替え・管理セクション。
 */
export function SidebarWorkspaceSection({
  workspaces,
  activeWorkspaceId,
  isReadOnly,
  onSelectWorkspace,
  onOpenWorkspaceModal,
  onCloseMobile,
}: SidebarWorkspaceSectionProps) {
  return (
    <div className="border-b border-[#e5e5e6] px-3 py-2.5 dark:border-[#181a1f]">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wider text-[#696c77] uppercase dark:text-[#7f848e]">
          ワークスペース
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <select
          aria-label="ワークスペースを選択"
          value={activeWorkspaceId}
          onChange={(e) => {
            onSelectWorkspace(e.target.value)
            onCloseMobile?.()
          }}
          className="min-w-0 flex-1 rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-base font-medium text-[#383a42] focus:border-[#4078f2] focus:ring-2 focus:ring-[#4078f2]/20 focus:outline-none md:text-sm dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#d7dae0] dark:focus:border-[#61afef] dark:focus:ring-[#61afef]/20"
        >
          {workspaces.map((ws) => (
            <option key={ws.id} value={ws.id}>
              {ws.name}
            </option>
          ))}
        </select>
        {!isReadOnly && (
          <button
            type="button"
            onClick={() => {
              onOpenWorkspaceModal()
              onCloseMobile?.()
            }}
            title="ワークスペースを管理"
            aria-label="ワークスペースを管理"
            className="shrink-0 rounded-lg border border-[#dbdbdc] bg-white p-1.5 text-[#696c77] transition-colors hover:bg-black/5 hover:text-[#383a42] dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
          >
            <Settings className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
