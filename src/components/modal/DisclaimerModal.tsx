import { For } from 'solid-js'
import { X } from 'lucide-solid'
import { DISCLAIMER_SECTIONS } from '../../domain/disclaimer'
import { useModalEscape } from '../../hooks'
import { IconButton } from '../ui/IconButton'
import { ModalOverlay } from '../ui/ModalOverlay'

interface DisclaimerModalProps {
  onClose: () => void
}

/**
 * アプリ全般の免責事項を表示する独立モーダル。
 */
export function DisclaimerModal(props: DisclaimerModalProps) {
  useModalEscape({ onEscape: () => props.onClose() })

  return (
    <ModalOverlay zIndexClassName="z-[60]" onClose={() => props.onClose()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="免責事項"
        class="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-th-border bg-th-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div class="flex items-center justify-between border-b border-th-border px-5 py-3.5">
          <h2 class="text-sm font-bold text-th-text">免責事項</h2>
          <IconButton
            onClick={() => props.onClose()}
            label="閉じる"
            icon={<X class="h-4.5 w-4.5" aria-hidden="true" />}
          />
        </div>

        <div class="space-y-3 overflow-y-auto p-5 text-xs">
          <For each={DISCLAIMER_SECTIONS}>
            {(section) => (
              <section class="rounded-xl border border-th-border bg-th-bg p-3.5">
                <h3 class="mb-1.5 font-semibold text-th-text">
                  {section.title}
                </h3>
                <div class="space-y-1.5 leading-relaxed text-th-text-muted">
                  <For each={section.paragraphs}>
                    {(paragraph) => <p>{paragraph}</p>}
                  </For>
                </div>
              </section>
            )}
          </For>
        </div>
      </div>
    </ModalOverlay>
  )
}
