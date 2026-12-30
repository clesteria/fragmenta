import { For } from 'solid-js'
import { getDisclaimerSections } from '../../domain/disclaimer'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape } from '../../hooks'
import { isTauriRuntime } from '../../storage/runtime'
import { FullScreenTextDialog } from '../ui/FullScreenTextDialog'

interface DisclaimerModalProps {
  locale?: Locale
  onClose: () => void
}

/**
 * アプリ全般の免責事項を Third-party licenses と同じ全画面オーバーレイ上で
 * 読みやすい見出し・段落マークアップにより表示する。
 */
export function DisclaimerModal(props: DisclaimerModalProps) {
  useModalEscape({ onEscape: () => props.onClose() })
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const sections = getDisclaimerSections(isTauriRuntime())

  return (
    <FullScreenTextDialog
      ariaLabel="Disclaimer"
      closeAriaLabel="Close disclaimer"
      onClose={() => props.onClose()}
    >
      <div class="mx-auto max-w-2xl space-y-6 text-sm leading-relaxed text-white/90">
        <For each={sections}>
          {(section) => (
            <section class="space-y-2">
              <h2 class="text-base font-semibold text-white">
                {getLocalizedText(locale(), section.title)}
              </h2>
              <div class="space-y-2 text-white/85">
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
    </FullScreenTextDialog>
  )
}
