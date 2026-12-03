import { X } from 'lucide-react'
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
export function DisclaimerModal({ onClose }: DisclaimerModalProps) {
  useModalEscape({ onEscape: onClose })

  return (
    <ModalOverlay zIndexClassName="z-[60]" onClose={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="免責事項"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--th-border)] bg-[var(--th-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--th-border)] px-5 py-3.5">
          <h2 className="text-sm font-bold text-[var(--th-text)]">免責事項</h2>
          <IconButton
            onClick={onClose}
            label="閉じる"
            icon={<X className="h-4.5 w-4.5" aria-hidden="true" />}
          />
        </div>

        <div className="space-y-3 overflow-y-auto p-5 text-xs">
          {DISCLAIMER_SECTIONS.map((section) => (
            <section
              key={section.id}
              className="rounded-xl border border-[var(--th-border)] bg-[var(--th-bg)] p-3.5"
            >
              <h3 className="mb-1.5 font-semibold text-[var(--th-text)]">
                {section.title}
              </h3>
              <div className="space-y-1.5 leading-relaxed text-[var(--th-text-muted)]">
                {section.paragraphs.map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </ModalOverlay>
  )
}
