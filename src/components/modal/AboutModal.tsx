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

        <div className="space-y-4 overflow-y-auto p-5 text-xs">
          {/* ロゴ・アプリ名 */}
          <div className="flex items-center gap-3">
            <img
              src="./favicon.svg"
              alt="fragmenta ロゴ"
              className="h-9 w-9 shrink-0 rounded-lg"
            />
            <div className="text-base font-bold text-[var(--th-text)]">
              fragmenta
            </div>
          </div>

          {/* 基本情報 */}
          <dl className="space-y-2 text-[11px]">
            <div className="flex flex-col gap-0.5">
              <dt className="font-semibold text-[var(--th-text)]">権利者</dt>
              <dd className="text-[var(--th-text-muted)]">
                Copyright (c) 2026 clesteria
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="font-semibold text-[var(--th-text)]">
                ライセンス
              </dt>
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

          {/* ビルド情報 */}
          <div className="border-t border-[var(--th-border)] pt-3.5">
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
                <ExternalLink
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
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
        </div>

        {/* 右下フッターリンク */}
        <div className="flex items-center justify-end gap-4 whitespace-nowrap border-t border-[var(--th-border)] px-5 py-3 text-[11px]">
          <button
            type="button"
            onClick={onOpenDisclaimer}
            className="text-[var(--th-accent-text)] hover:underline"
          >
            免責
          </button>
          <a
            href="./THIRD-PARTY-LICENSES.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[var(--th-accent-text)] hover:underline"
          >
            <span>サードパーティライセンス</span>
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </div>
    </ModalOverlay>
  )
}
