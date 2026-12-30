import { For } from 'solid-js'
import { getDisclaimerSections } from '../../domain/disclaimer'
import { isTauriRuntime } from '../../storage/runtime'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape } from '../../hooks'
import { DialogShell } from '../ui/DialogShell'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'

interface DisclaimerModalProps {
  locale?: Locale
  onClose: () => void
}

/**
 * アプリ全般の免責事項を表示する独立モーダル。
 */
export function DisclaimerModal(props: DisclaimerModalProps) {
  useModalEscape({ onEscape: () => props.onClose() })
  const locale = () => props.locale ?? DEFAULT_LOCALE

  const sections = getDisclaimerSections(isTauriRuntime())

  return (
    <ModalOverlay zIndexClassName="z-[60]" onClose={() => props.onClose()}>
      <DialogShell ariaLabel="Disclaimer" size="lg" scrollable>
        <ModalHeader title="Disclaimer" onClose={() => props.onClose()} />

        <div class="space-y-3 overflow-y-auto p-5 text-xs">
          <For each={sections}>
            {(section) => (
              <section class="rounded-xl border border-th-border bg-th-bg p-3.5">
                <h3 class="mb-1.5 font-semibold text-th-text">
                  {getLocalizedText(locale(), section.title)}
                </h3>
                <div class="space-y-1.5 leading-relaxed text-th-text-muted">
                  <For each={section.paragraphs}>
                    {(paragraph) => (
                      <p>{getLocalizedText(locale(), paragraph)}</p>
                    )}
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
