import { createSignal, Show } from 'solid-js'
import { ExternalLink, X } from '@lucide/solid'
import { buildCommitUrl } from '../../domain'
import { useModalEscape } from '../../hooks'
import { openExternalUrl } from '../../storage/externalLink'
import { isTauriRuntime } from '../../storage/runtime'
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
  const [isLicensesOpen, setIsLicensesOpen] = createSignal(false)
  const [licensesText, setLicensesText] = createSignal<string | null>(null)
  const [licensesError, setLicensesError] = createSignal<string | null>(null)
  const [isLoadingLicenses, setIsLoadingLicenses] = createSignal(false)

  useModalEscape({
    onEscape: () => {
      if (isLicensesOpen()) {
        setIsLicensesOpen(false)
        return
      }
      props.onClose()
    },
  })

  const repoUrl = __APP_REPO_URL__ || DEFAULT_REPO_URL
  const commitUrl = buildCommitUrl(__APP_REPO_URL__, __APP_COMMIT_HASH__)

  const handleExternalClick = (e: MouseEvent, href: string) => {
    if (isTauriRuntime()) {
      e.preventDefault()
      void openExternalUrl(href)
    }
  }

  const handleOpenLicenses = async () => {
    setIsLicensesOpen(true)
    if (licensesText() !== null || isLoadingLicenses()) return
    setIsLoadingLicenses(true)
    setLicensesError(null)
    try {
      const res = await fetch(
        `${import.meta.env.BASE_URL}THIRD-PARTY-LICENSES.txt`,
      )
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      }
      setLicensesText(await res.text())
    } catch {
      setLicensesError('Failed to load third-party licenses.')
    } finally {
      setIsLoadingLicenses(false)
    }
  }

  return (
    <>
      <ModalOverlay onClose={() => props.onClose()}>
        <DialogShell ariaLabel="About" size="md" scrollable>
          <ModalHeader title="About" onClose={() => props.onClose()} />

          <div class="flex flex-col items-center overflow-y-auto px-6 pt-8 pb-7 text-center text-xs">
            <div class="flex flex-col items-center">
              <img
                src={`${import.meta.env.BASE_URL}favicon.svg`}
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
                  onClick={(e) => handleExternalClick(e, repoUrl)}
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
                      onClick={(e) => handleExternalClick(e, url())}
                      title={__APP_COMMIT_HASH__}
                      class="inline-flex max-w-full items-center justify-center gap-1 font-mono text-th-text transition-colors hover:text-th-accent-text hover:underline"
                    >
                      <span class="truncate">Build: {__APP_COMMIT_HASH__}</span>
                      <ExternalLink
                        class="h-3 w-3 shrink-0"
                        aria-hidden="true"
                      />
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
            <button
              type="button"
              onClick={() => void handleOpenLicenses()}
              class="text-th-text-muted transition-colors hover:text-th-text hover:underline"
            >
              Third-party licenses
            </button>
          </div>
        </DialogShell>
      </ModalOverlay>

      <Show when={isLicensesOpen()}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Third-party licenses"
          class="fixed inset-0 z-[70] flex flex-col bg-black/85 text-white backdrop-blur-sm"
        >
          <div class="flex items-center justify-end px-5 py-3">
            <button
              type="button"
              aria-label="Close third-party licenses"
              onClick={() => setIsLicensesOpen(false)}
              class="rounded-full p-2 text-white/80 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X class="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div class="flex-1 overflow-y-auto px-6 pb-10">
            <Show
              when={!isLoadingLicenses()}
              fallback={
                <p class="mx-auto max-w-4xl text-xs text-white/70">
                  Loading...
                </p>
              }
            >
              <Show
                when={!licensesError()}
                fallback={
                  <p class="mx-auto max-w-4xl text-xs text-red-300">
                    {licensesError()}
                  </p>
                }
              >
                <pre class="mx-auto max-w-4xl font-mono text-2xs leading-relaxed whitespace-pre-wrap break-words text-white/90">
                  {licensesText() ?? ''}
                </pre>
              </Show>
            </Show>
          </div>
        </div>
      </Show>
    </>
  )
}
