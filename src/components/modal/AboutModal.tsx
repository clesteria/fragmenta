import { Show } from 'solid-js'
import { ExternalLink } from 'lucide-solid'
import { buildCommitUrl } from '../../domain'
import { useModalEscape } from '../../hooks'
import { DialogShell } from '../ui/DialogShell'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'

const DEFAULT_REPO_URL = 'https://github.com/clesteria/fragmenta'

interface AboutModalProps {
  onOpenDisclaimer: () => void
  onClose: () => void
}

/**
 * 「このアプリについて」モーダル。
 */
export function AboutModal(props: AboutModalProps) {
  useModalEscape({ onEscape: () => props.onClose() })

  const repoUrl = __APP_REPO_URL__ || DEFAULT_REPO_URL
  const commitUrl = buildCommitUrl(__APP_REPO_URL__, __APP_COMMIT_HASH__)

  return (
    <ModalOverlay onClose={() => props.onClose()}>
      <DialogShell ariaLabel="About" size="md" scrollable>
        <ModalHeader
          title="About"
          onClose={() => props.onClose()}
        />

        <div class="flex flex-col items-center overflow-y-auto px-6 pt-8 pb-7 text-center text-xs">
          <div class="flex flex-col items-center">
            <img
              src="./favicon.svg"
              alt="fragmenta logo"
              class="h-18 w-18 shrink-0 rounded-2xl"
            />
            <div class="mt-3 mb-2 text-2xl font-bold tracking-tight text-th-text">
              fragmenta
            </div>
            <div class="text-2xs text-th-text-muted">
              Copyright (c) 2026 clesteria
            </div>
          </div>

          <div class="mt-6 w-full space-y-1.5 text-2xs">
            <div>
              <a
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center justify-center gap-1 break-all text-th-text transition-colors hover:text-th-accent-text hover:underline"
              >
                <span>{repoUrl}</span>
                <ExternalLink class="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            </div>

            <div>
              <Show
                when={commitUrl}
                fallback={
                  <div
                    title={__APP_COMMIT_HASH__}
                    class="truncate font-mono text-th-text"
                  >
                    Build: {__APP_COMMIT_HASH__}
                  </div>
                }
              >
                {(url) => (
                  <a
                    href={url()}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={__APP_COMMIT_HASH__}
                    class="inline-flex max-w-full items-center justify-center gap-1 font-mono text-th-text transition-colors hover:text-th-accent-text hover:underline"
                  >
                    <span class="truncate">Build: {__APP_COMMIT_HASH__}</span>
                    <ExternalLink class="h-3 w-3 shrink-0" aria-hidden="true" />
                  </a>
                )}
              </Show>
            </div>
          </div>

          <div class="mt-6 pb-1 text-2xs text-th-text-muted">
            GNU Affero General Public License v3.0 (AGPL-3.0)
          </div>
        </div>

        <div class="flex items-center justify-end gap-4 whitespace-nowrap border-t border-th-border px-5 py-3 text-2xs">
          <button
            type="button"
            onClick={() => props.onOpenDisclaimer()}
            class="text-th-text-muted transition-colors hover:text-th-text hover:underline"
          >
            Disclaimer
          </button>
          <a
            href="./THIRD-PARTY-LICENSES.txt"
            target="_blank"
            rel="noopener noreferrer"
            class="inline-flex items-center gap-1 text-th-text-muted transition-colors hover:text-th-text hover:underline"
          >
            <span>Third-party licenses</span>
            <ExternalLink class="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
