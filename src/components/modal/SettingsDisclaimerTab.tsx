import { DISCLAIMER_SECTIONS } from '../../domain/disclaimer'

/**
 * 設定モーダルの免責事項タブ。
 */
export function SettingsDisclaimerTab() {
  return (
    <div className="space-y-3">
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
  )
}
