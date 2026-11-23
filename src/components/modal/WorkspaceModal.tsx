import { useState } from 'react'
import { AlertTriangle, Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { RemoteConflictError } from '../../byos'
import { validateWorkspaceId } from '../../domain'
import type { WorkspaceConflictState } from '../../hooks'
import type { WorkspaceIconKey, WorkspaceMeta } from '../../types'
import { WORKSPACE_ICONS, WorkspaceIcon } from '../workspaceIcons'

interface WorkspaceModalProps {
  workspaces: WorkspaceMeta[]
  activeWorkspaceId: string
  workspaceConflict?: WorkspaceConflictState | null
  onSelectWorkspace: (id: string) => void
  onCreateWorkspace: (input: {
    name: string
    id?: string
    icon?: WorkspaceIconKey
  }) => Promise<WorkspaceMeta>
  onUpdateWorkspace: (
    oldId: string,
    input: { name: string; id: string; icon?: WorkspaceIconKey },
  ) => Promise<WorkspaceMeta>
  onDeleteWorkspace: (id: string) => Promise<void>
  onAcceptRemoteConflict?: () => Promise<void>
  onOverwriteConflict?: () => Promise<void>
  onClose: () => void
}

/**
 * ワークスペースの作成・名前/ID変更・削除を行うモーダル。
 */
export function WorkspaceModal({
  workspaces,
  activeWorkspaceId,
  workspaceConflict = null,
  onSelectWorkspace,
  onCreateWorkspace,
  onUpdateWorkspace,
  onDeleteWorkspace,
  onAcceptRemoteConflict,
  onOverwriteConflict,
  onClose,
}: WorkspaceModalProps) {
  const [newName, setNewName] = useState('')
  const [newId, setNewId] = useState('')
  const [newIcon, setNewIcon] = useState<WorkspaceIconKey>('sticky-note')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editId, setEditId] = useState('')
  const [editIcon, setEditIcon] = useState<WorkspaceIconKey>('sticky-note')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const existingIds = workspaces.map((w) => w.id)

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const trimmedName = newName.trim()
    if (!trimmedName) {
      setFormError('ワークスペース名を入力してください')
      return
    }
    const trimmedId = newId.trim()
    if (trimmedId) {
      const idErr = validateWorkspaceId(trimmedId, existingIds)
      if (idErr) {
        setFormError(idErr)
        return
      }
    }

    setIsSubmitting(true)
    try {
      await onCreateWorkspace({
        name: trimmedName,
        id: trimmedId || undefined,
        icon: newIcon,
      })
      setNewName('')
      setNewId('')
      setNewIcon('sticky-note')
    } catch (err) {
      if (err instanceof RemoteConflictError) return
      setFormError(
        err instanceof Error ? err.message : 'ワークスペースの作成に失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const startEdit = (ws: WorkspaceMeta) => {
    setFormError(null)
    setConfirmDeleteId(null)
    setEditingId(ws.id)
    setEditName(ws.name)
    setEditId(ws.id)
    setEditIcon(
      WORKSPACE_ICONS.some((item) => item.id === ws.icon)
        ? (ws.icon as WorkspaceIconKey)
        : 'sticky-note',
    )
  }

  const handleUpdate = async (oldId: string) => {
    setFormError(null)
    const trimmedName = editName.trim()
    if (!trimmedName) {
      setFormError('ワークスペース名を入力してください')
      return
    }
    const trimmedId = editId.trim()
    const idErr = validateWorkspaceId(trimmedId, existingIds, oldId)
    if (idErr) {
      setFormError(idErr)
      return
    }

    setIsSubmitting(true)
    try {
      await onUpdateWorkspace(oldId, {
        name: trimmedName,
        id: trimmedId,
        icon: editIcon,
      })
      setEditingId(null)
    } catch (err) {
      if (err instanceof RemoteConflictError) return
      setFormError(
        err instanceof Error ? err.message : 'ワークスペースの更新に失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async (id: string) => {
    setFormError(null)
    setIsSubmitting(true)
    try {
      await onDeleteWorkspace(id)
      setConfirmDeleteId(null)
    } catch (err) {
      if (err instanceof RemoteConflictError) return
      setFormError(
        err instanceof Error ? err.message : 'ワークスペースの削除に失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleAcceptRemote = async () => {
    if (!onAcceptRemoteConflict || isSubmitting) return
    setFormError(null)
    setIsSubmitting(true)
    try {
      await onAcceptRemoteConflict()
      setEditingId(null)
      setConfirmDeleteId(null)
      setNewName('')
      setNewId('')
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : '最新データの読み込みに失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleForceOverwrite = async () => {
    if (!onOverwriteConflict || isSubmitting) return
    setFormError(null)
    setIsSubmitting(true)
    try {
      await onOverwriteConflict()
      setEditingId(null)
      setConfirmDeleteId(null)
      setNewName('')
      setNewId('')
    } catch (err) {
      if (err instanceof RemoteConflictError) return
      setFormError(
        err instanceof Error ? err.message : '上書き保存に失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  const renderIconPicker = (
    selected: WorkspaceIconKey,
    onSelect: (icon: WorkspaceIconKey) => void,
  ) => (
    <div>
      <label className="mb-1.5 block text-[11px] font-medium text-[#696c77] dark:text-[#9da5b4]">
        アイコン
      </label>
      <div className="flex flex-wrap gap-1.5">
        {WORKSPACE_ICONS.map(({ id, label, Icon }) => {
          const isSelected = selected === id
          return (
            <button
              key={id}
              type="button"
              disabled={isSubmitting}
              onClick={() => onSelect(id)}
              title={label}
              aria-label={label}
              aria-pressed={isSelected}
              className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors disabled:opacity-50 ${
                isSelected
                  ? 'border-[#4078f2] bg-[#4078f2]/12 text-[#4078f2] dark:border-[#61afef] dark:bg-[#61afef]/15 dark:text-[#61afef]'
                  : 'border-[#dbdbdc] bg-white text-[#696c77] hover:bg-black/5 hover:text-[#383a42] dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
            </button>
          )
        })}
      </div>
    </div>
  )

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#e5e5e6] bg-[#fafafa] shadow-2xl dark:border-[#181a1f] dark:bg-[#21252b]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-[#e5e5e6] px-5 py-4 dark:border-[#181a1f]">
          <h2 className="text-base font-bold text-[#383a42] dark:text-[#d7dae0]">
            ワークスペースの管理
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded-lg p-1.5 text-[#696c77] hover:bg-black/5 hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5">
          {workspaceConflict && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-[#6e5a33] dark:bg-[#3b3325] dark:text-[#e5c07b]">
              <div className="flex items-start gap-2">
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    他の端末やブラウザでワークスペース一覧が更新されています
                  </p>
                  <p className="mt-0.5 opacity-90">
                    {workspaceConflict.operationLabel}
                    の反映中に競合が発生しました。最新の一覧を読み込むか、現在の操作で上書きするかを選択してください。
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleAcceptRemote()}
                      className="rounded-md border border-amber-400 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50 dark:border-[#e5c07b]/50 dark:bg-[#21252b] dark:text-[#e5c07b] dark:hover:bg-[#2c313c]"
                    >
                      最新を読み込む（変更を破棄）
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => void handleForceOverwrite()}
                      className="rounded-md bg-amber-600 px-2.5 py-1 font-semibold text-white hover:bg-amber-700 disabled:opacity-50 dark:bg-[#e5c07b] dark:text-[#21252b] dark:hover:bg-[#ebd09a]"
                    >
                      この内容で上書きする
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {formError && (
            <div className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-[#6e424a] dark:bg-[#3f292e] dark:text-[#e06c75]">
              {formError}
            </div>
          )}

          {/* 既存ワークスペース一覧 */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold tracking-wider text-[#696c77] uppercase dark:text-[#7f848e]">
              ワークスペース一覧
            </h3>
            <div className="space-y-2">
              {workspaces.map((ws) => {
                const isActive = ws.id === activeWorkspaceId
                const isEditing = editingId === ws.id
                const isConfirmingDelete = confirmDeleteId === ws.id

                return (
                  <div
                    key={ws.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      isActive
                        ? 'border-[#4078f2] bg-[#4078f2]/5 dark:border-[#61afef] dark:bg-[#61afef]/10'
                        : 'border-[#dbdbdc] bg-white dark:border-[#3e4451] dark:bg-[#282c34]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#696c77] dark:text-[#9da5b4]">
                              ワークスペース名
                            </label>
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              disabled={isSubmitting}
                              className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-base text-[#383a42] focus:border-[#4078f2] focus:outline-none md:text-sm dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#d7dae0] dark:focus:border-[#61afef]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#696c77] dark:text-[#9da5b4]">
                              ID（英数字・ハイフン・アンダースコア）
                            </label>
                            <input
                              type="text"
                              value={editId}
                              onChange={(e) => setEditId(e.target.value)}
                              disabled={isSubmitting}
                              className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 font-mono text-base text-[#383a42] focus:border-[#4078f2] focus:outline-none md:text-xs dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#d7dae0] dark:focus:border-[#61afef]"
                            />
                          </div>
                        </div>
                        {renderIconPicker(editIcon, setEditIcon)}
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-[#dbdbdc] px-2.5 py-1 text-xs font-medium text-[#383a42] hover:bg-black/5 disabled:opacity-50 dark:border-[#3e4451] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                          >
                            キャンセル
                          </button>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => void handleUpdate(ws.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#4078f2] px-3 py-1 text-xs font-semibold text-white hover:bg-[#3265d6] disabled:opacity-50 dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>保存</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectWorkspace(ws.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#c18401] text-white dark:bg-[#e5c07b] dark:text-[#21252b]">
                              <WorkspaceIcon icon={ws.icon} className="h-3.5 w-3.5" />
                            </span>
                            <span className="truncate text-sm font-semibold text-[#383a42] dark:text-[#d7dae0]">
                              {ws.name}
                            </span>
                            {isActive && (
                              <span className="shrink-0 rounded-full bg-[#4078f2]/15 px-2 py-0.5 text-[10px] font-semibold text-[#4078f2] dark:bg-[#61afef]/20 dark:text-[#61afef]">
                                使用中
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11px] text-[#696c77] dark:text-[#7f848e]">
                            {ws.id}
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center gap-1">
                          {isConfirmingDelete ? (
                            <>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => void handleDelete(ws.id)}
                                className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                              >
                                削除する
                              </button>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-[#dbdbdc] px-2 py-1 text-xs text-[#696c77] hover:bg-black/5 dark:border-[#3e4451] dark:text-[#9da5b4]"
                              >
                                戻る
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => startEdit(ws)}
                                title="名前・IDを編集"
                                aria-label={`${ws.name} を編集`}
                                className="rounded-lg p-1.5 text-[#696c77] hover:bg-black/5 hover:text-[#383a42] disabled:opacity-50 dark:text-[#9da5b4] dark:hover:bg-[#2c313c] dark:hover:text-[#d7dae0]"
                              >
                                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                disabled={isSubmitting || workspaces.length <= 1}
                                onClick={() => {
                                  setEditingId(null)
                                  setConfirmDeleteId(ws.id)
                                }}
                                title={
                                  workspaces.length <= 1
                                    ? '最後のワークスペースは削除できません'
                                    : 'ワークスペースを削除'
                                }
                                aria-label={`${ws.name} を削除`}
                                className="rounded-lg p-1.5 text-[#696c77] hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 dark:text-[#9da5b4] dark:hover:bg-[#3f292e] dark:hover:text-[#e06c75]"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>

          {/* 新規作成フォーム */}
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="space-y-3 rounded-xl border border-[#dbdbdc] bg-white p-4 dark:border-[#3e4451] dark:bg-[#282c34]"
          >
            <h3 className="text-xs font-semibold tracking-wider text-[#696c77] uppercase dark:text-[#7f848e]">
              新規ワークスペースを作成
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[#383a42] dark:text-[#d7dae0]">
                  ワークスペース名 <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="例: 設計メモ"
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-[#dbdbdc] bg-white px-3 py-1.5 text-base text-[#383a42] placeholder:text-[#a0a1a7] focus:border-[#4078f2] focus:outline-none md:text-sm dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#d7dae0] dark:placeholder:text-[#5c6370] dark:focus:border-[#61afef]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#383a42] dark:text-[#d7dae0]">
                  ID（任意・空欄で自動生成）
                </label>
                <input
                  type="text"
                  value={newId}
                  onChange={(e) => setNewId(e.target.value)}
                  placeholder="例: design-notes"
                  disabled={isSubmitting}
                  className="w-full rounded-lg border border-[#dbdbdc] bg-white px-3 py-1.5 font-mono text-base text-[#383a42] placeholder:text-[#a0a1a7] focus:border-[#4078f2] focus:outline-none md:text-xs dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#d7dae0] dark:placeholder:text-[#5c6370] dark:focus:border-[#61afef]"
                />
              </div>
            </div>
            {renderIconPicker(newIcon, setNewIcon)}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#4078f2] px-4 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-[#3265d6] disabled:opacity-50 dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>作成する</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
