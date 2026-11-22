import { useState } from 'react'
import { Cloud, HardDrive, KeyRound, X } from 'lucide-react'
import { getRedirectUri, type ByosConfig, type StorageMode } from '../../byos'

interface ByosSettingsModalProps {
  config: ByosConfig
  isAuthenticated: boolean
  onSave: (nextConfig: ByosConfig) => void
  onLogin: () => void
  onLogout: () => void
  onClose: () => void
}

export function ByosSettingsModal({
  config,
  isAuthenticated,
  onSave,
  onLogin,
  onLogout,
  onClose,
}: ByosSettingsModalProps) {
  const [mode, setMode] = useState<StorageMode>(config.mode)
  const [gitlabUrl, setGitlabUrl] = useState(config.gitlabUrl)
  const [projectId, setProjectId] = useState(config.projectId)
  const [branch, setBranch] = useState(config.branch)
  const [filePath, setFilePath] = useState(config.filePath)
  const [clientId, setClientId] = useState(config.clientId)
  const [publicJsonUrl, setPublicJsonUrl] = useState(config.publicJsonUrl)

  const redirectUri = getRedirectUri()

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    onSave({
      mode,
      gitlabUrl,
      projectId,
      branch,
      filePath,
      clientId,
      publicJsonUrl,
    })
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#dbdbdc] bg-white shadow-2xl dark:border-[#3e4451] dark:bg-[#282c34]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#dbdbdc] px-5 py-3.5 dark:border-[#3e4451]">
          <h2 className="text-sm font-bold text-[#383a42] dark:text-[#d7dae0]">
            データの保存先設定
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="閉じる"
            className="rounded-lg p-1.5 text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          {/* 動作モード切替 */}
          <div>
            <label className="mb-1.5 block font-semibold text-[#383a42] dark:text-[#abb2bf]">
              保存先
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('local')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors ${
                  mode === 'local'
                    ? 'border-[#4078f2] bg-[#e2e8f8] text-[#2850a7] dark:border-[#61afef] dark:bg-[#2c313c] dark:text-[#61afef]'
                    : 'border-[#dbdbdc] text-[#696c77] hover:bg-black/4 dark:border-[#3e4451] dark:text-[#9da5b4]'
                }`}
              >
                <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>このブラウザのみ</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('byos')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 font-medium transition-colors ${
                  mode === 'byos'
                    ? 'border-[#4078f2] bg-[#e2e8f8] text-[#2850a7] dark:border-[#61afef] dark:bg-[#2c313c] dark:text-[#61afef]'
                    : 'border-[#dbdbdc] text-[#696c77] hover:bg-black/4 dark:border-[#3e4451] dark:text-[#9da5b4]'
                }`}
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>GitLab に保存（外部連携）</span>
              </button>
            </div>
          </div>

          {mode === 'byos' && (
            <div className="space-y-3 rounded-xl border border-[#dbdbdc] bg-[#f7f7f8] p-3.5 dark:border-[#3e4451] dark:bg-[#21252b]">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                    GitLab の URL
                  </label>
                  <input
                    type="url"
                    value={gitlabUrl}
                    onChange={(e) => setGitlabUrl(e.target.value)}
                    placeholder="https://gitlab.com"
                    className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-[#383a42] focus:border-[#4078f2] focus:outline-none dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                    プロジェクト（ID または パス）
                  </label>
                  <input
                    type="text"
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    placeholder="username/my-notes"
                    className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-[#383a42] focus:border-[#4078f2] focus:outline-none dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                    ブランチ
                  </label>
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    placeholder="main"
                    className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-[#383a42] focus:border-[#4078f2] focus:outline-none dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                    保存ファイル名
                  </label>
                  <input
                    type="text"
                    value={filePath}
                    onChange={(e) => setFilePath(e.target.value)}
                    placeholder="notes.json"
                    className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-[#383a42] focus:border-[#4078f2] focus:outline-none dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                  アプリ連携用 Client ID（編集する場合のみ）
                </label>
                <input
                  type="text"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  placeholder="GitLab で発行した Client ID"
                  className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-[#383a42] focus:border-[#4078f2] focus:outline-none dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                />
                <p className="mt-1 text-[11px] text-[#696c77] dark:text-[#7f848e]">
                  コールバック URL: <code className="select-all">{redirectUri}</code>
                </p>
              </div>

              <div>
                <label className="mb-1 block font-medium text-[#696c77] dark:text-[#9da5b4]">
                  公開データの URL（未ログインで閲覧する場合・任意）
                </label>
                <input
                  type="text"
                  value={publicJsonUrl}
                  onChange={(e) => setPublicJsonUrl(e.target.value)}
                  placeholder="例: ./notes.json（空欄時は GitLab から直接読み込み）"
                  className="w-full rounded-lg border border-[#dbdbdc] bg-white px-2.5 py-1.5 text-[#383a42] focus:border-[#4078f2] focus:outline-none dark:border-[#3e4451] dark:bg-[#282c34] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                />
              </div>

              <div className="flex items-center justify-between border-t border-[#dbdbdc] pt-2.5 dark:border-[#3e4451]">
                <span className="text-[11px] text-[#696c77] dark:text-[#9da5b4]">
                  ログイン状態: {isAuthenticated ? 'ログイン済み（編集可能）' : '未ログイン（閲覧のみ）'}
                </span>
                {isAuthenticated ? (
                  <button
                    type="button"
                    onClick={onLogout}
                    className="rounded-md border border-rose-300 px-2.5 py-1 font-medium text-rose-700 hover:bg-rose-50 dark:border-[#6e424a] dark:text-[#e06c75] dark:hover:bg-[#3f292e]"
                  >
                    ログアウト
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!clientId.trim()}
                    onClick={() => {
                      onSave({
                        mode,
                        gitlabUrl,
                        projectId,
                        branch,
                        filePath,
                        clientId,
                        publicJsonUrl,
                      })
                      onLogin()
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-[#4078f2] px-2.5 py-1 font-semibold text-white hover:bg-[#3265d6] disabled:opacity-45 dark:bg-[#61afef] dark:text-[#21252b]"
                  >
                    <KeyRound className="h-3 w-3" aria-hidden="true" />
                    <span>GitLab でログイン</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3.5 py-1.5 font-medium text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10"
            >
              キャンセル
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#4078f2] px-4 py-1.5 font-semibold text-white shadow-xs hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
            >
              設定を保存
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
