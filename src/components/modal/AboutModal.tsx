import { useState } from 'react'
import { ExternalLink, X } from 'lucide-react'
import { buildCommitUrl } from '../../domain'
import { useModalEscape } from '../../hooks'
import { IconButton } from '../ui/IconButton'
import { ModalOverlay } from '../ui/ModalOverlay'

const DEFAULT_REPO_URL = 'https://github.com/clesteria/fragmenta'

interface AboutModalProps {
  onOpenDisclaimer: () => void
  onClose: () => void
}

/**
 * 「このアプリについて」モーダル（アプリ情報・ビルド情報・免責／サードパーティライセンス導線）。
 */
export function AboutModal({ onOpenDisclaimer, onClose }: AboutModalProps) {

  useModalEscape({ onEscape: onClose })

  const repoUrl = __APP_REPO_URL__ || DEFAULT_REPO_URL
  const commitUrl = buildCommitUrl(__APP_REPO_URL__, __APP_COMMIT_HASH__)


  return (
    <ModalOverlay onClose={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="このアプリについて"
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--th-border)] bg-[var(--th-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex items-center justify-between border-b border-[var(--th-border)] px-5 py-3.5">
          <h2 className="text-sm font-bold text-[var(--th-text)]">
            このアプリについて
          </h2>
          <IconButton
            onClick={onClose}
            label="閉じる"
            icon={<X className="h-4.5 w-4.5" aria-hidden="true" />}
          />
        </div>

        <div className="flex flex-col items-center overflow-y-auto px-6 pt-8 pb-7 text-center text-xs">
          {/* ロゴ・アプリ名・権利者 */}
          <div className="flex flex-col items-center">
            <img
              src="./favicon.svg"
              alt="fragmenta ロゴ"
              className="h-18 w-18 shrink-0 rounded-2xl"
            />
            <div className="mt-3 mb-2 text-2xl font-bold tracking-tight text-[var(--th-text)]">
              fragmenta
            </div>
            <div className="text-[11px] text-[var(--th-text-muted)]">
              Copyright (c) 2026 clesteria
            </div>
          </div>

          {/* 配布リポジトリ・ビルド情報グループ */}
          <div className="mt-6 w-full space-y-1.5 text-[11px]">
            <div>
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 break-all text-[var(--th-text)] transition-colors hover:text-[var(--th-accent-text)] hover:underline"
              >
                <span>{repoUrl}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            </div>

            <div>
              {commitUrl ? (
                <a
                  href={commitUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={__APP_COMMIT_HASH__}
                  className="inline-flex max-w-full items-center justify-center gap-1 font-mono text-[var(--th-text)] transition-colors hover:text-[var(--th-accent-text)] hover:underline"
                >
                  <span className="truncate">Build: {__APP_COMMIT_HASH__}</span>
                  <ExternalLink
                    className="h-3 w-3 shrink-0"
                    aria-hidden="true"
                  />
                </a>
              ) : (
                <div
                  title={__APP_COMMIT_HASH__}
                  className="truncate font-mono text-[var(--th-text)]"
                >
                  Build: {__APP_COMMIT_HASH__}
                </div>
              )}
            </div>
          </div>

          {/* ライセンス */}
          <div className="mt-6 pb-1 text-[11px] text-[var(--th-text-muted)]">
            GNU Affero General Public License v3.0 (AGPL-3.0)
          </div>
        </div>

        {/* 右下フッターリンク */}
        <div className="flex items-center justify-end gap-4 whitespace-nowrap border-t border-[var(--th-border)] px-5 py-3 text-[11px]">
          <button
            type="button"
            onClick={onOpenDisclaimer}
            className="text-[var(--th-text-muted)] transition-colors hover:text-[var(--th-text)] hover:underline"
          >
            免責
          </button>
          <a
            href="./THIRD-PARTY-LICENSES.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[var(--th-text-muted)] transition-colors hover:text-[var(--th-text)] hover:underline"
          >
            <span>サードパーティライセンス</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>
    </ModalOverlay>
  )
}
