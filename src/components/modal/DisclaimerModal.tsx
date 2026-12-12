import { For } from 'solid-js'
import { DISCLAIMER_SECTIONS } from '../../domain/disclaimer'
import { useModalEscape } from '../../hooks'
import { DialogShell } from '../ui/DialogShell'
import { ModalHeader } from '../ui/ModalHeader'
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
      <DialogShell ariaLabel="Disclaimer" size="lg" scrollable>
        <ModalHeader title="Disclaimer" onClose={() => props.onClose()} />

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
      </DialogShell>
    </ModalOverlay>
  )
}
