import { useEffect, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { buildCommitUrl } from '../../domain'

const DEFAULT_REPO_URL = 'https://github.com/clesteria/fragmenta'

/**
 * 設定モーダルの About タブ（アプリ情報・ビルド情報・サードパーティライセンス）。
 */
export function SettingsAboutTab() {
  const [thirdPartyLicenses, setThirdPartyLicenses] = useState<string | null>(
    null,
  )
  const [isLoadingLicenses, setIsLoadingLicenses] = useState(false)
  const [licensesError, setLicensesError] = useState<string | null>(null)

  const repoUrl = __APP_REPO_URL__ || DEFAULT_REPO_URL
  const commitUrl = buildCommitUrl(__APP_REPO_URL__, __APP_COMMIT_HASH__)

  useEffect(() => {
    if (thirdPartyLicenses !== null) {
      return
    }
    let cancelled = false
    setIsLoadingLicenses(true)
    setLicensesError(null)
    fetch('./THIRD-PARTY-LICENSES.txt')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`)
        }
        return res.text()
      })
      .then((text) => {
        if (!cancelled) {
          setThirdPartyLicenses(text)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLicensesError('ライセンス情報の読み込みに失敗しました')
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingLicenses(false)
        }
      })
    return () => {
      cancelled = true
    }
  }, [thirdPartyLicenses])


  return (
    <div className="space-y-5">
      {/* アプリ基本情報・ライセンス・連絡先 */}
      <div className="space-y-2.5">
        <div className="text-sm font-bold text-[var(--th-text)]">fragmenta</div>
        <dl className="space-y-2 text-[11px]">
          <div className="flex flex-col gap-0.5">
            <dt className="font-semibold text-[var(--th-text)]">権利者</dt>
            <dd className="text-[var(--th-text-muted)]">
              Copyright (c) 2026 clesteria
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-semibold text-[var(--th-text)]">ライセンス</dt>
            <dd className="text-[var(--th-text-muted)]">
              GNU Affero General Public License v3.0 (AGPL-3.0)
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-semibold text-[var(--th-text)]">
              配布元リポジトリ
            </dt>
            <dd>
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 break-all text-[var(--th-accent-text)] hover:underline"
              >
                <span>{repoUrl}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            </dd>
          </div>
        </dl>
      </div>

      {/* ビルド情報 */}
      <div className="border-t border-[var(--th-border)] pt-4">
        <div className="mb-1.5 font-semibold text-[var(--th-text)]">
          ビルド情報
        </div>
        {commitUrl ? (
          <a
            href={commitUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={__APP_COMMIT_HASH__}
            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 font-mono text-[11px] text-[var(--th-text-muted)] transition-colors hover:border-[var(--th-accent)] hover:text-[var(--th-accent)]"
          >
            <span className="truncate">Build: {__APP_COMMIT_HASH__}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          </a>
        ) : (
          <div
            title={__APP_COMMIT_HASH__}
            className="truncate rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-2 font-mono text-[11px] text-[var(--th-text-muted)]"
          >
            Build: {__APP_COMMIT_HASH__}
          </div>
        )}
      </div>

      {/* サードパーティライセンス */}
      <div className="border-t border-[var(--th-border)] pt-4">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="font-semibold text-[var(--th-text)]">
            サードパーティライセンス
          </span>
          <a
            href="./THIRD-PARTY-LICENSES.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-[var(--th-accent-text)] hover:underline"
          >
            <span>別タブで開く</span>
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </a>
        </div>
        {isLoadingLicenses ? (
          <div className="rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] px-3 py-4 text-center text-[11px] text-[var(--th-text-muted)]">
            読み込み中...
          </div>
        ) : licensesError ? (
          <div className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-2 text-[11px] text-[var(--th-danger-text)]">
            {licensesError}
          </div>
        ) : (
          <pre className="max-h-60 overflow-auto rounded-lg border border-[var(--th-border)] bg-[var(--th-bg)] p-3 font-mono text-[10px] leading-relaxed whitespace-pre-wrap break-words text-[var(--th-text-muted)]">
            {thirdPartyLicenses ?? ''}
          </pre>
        )}
      </div>
    </div>
  )
}
