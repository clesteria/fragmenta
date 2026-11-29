import { Pin } from 'lucide-react'
import type { Note, RelatedNote } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getNoteColorClass } from '../noteColors'

interface NoteRelatedSectionProps {
  relatedNotes: RelatedNote[]
  onSelectNote: (note: Note) => void
}

/**
 * フォーカスビューの引き出しモーダル内に表示する「関連する付箋（2ホップ関連）」一覧。
 */
export function NoteRelatedSection({
  relatedNotes,
  onSelectNote,
}: NoteRelatedSectionProps) {
  if (relatedNotes.length === 0) return null

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pt-1 pr-1 pb-1 sm:max-h-[60vh]">
      <div className="grid grid-cols-1 items-start gap-2.5 sm:grid-cols-2">
            {relatedNotes.map(({ note: rel, sharedTags }) => {
              const sharedIdSet = new Set(sharedTags.map((t) => t.id))
              return (
                <button
                  key={rel.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onSelectNote(rel)
                  }}
                  className={`flex flex-col items-stretch justify-start rounded-sm border p-2.5 text-left shadow-lg transition-all hover:shadow-xl hover:ring-1 hover:ring-[var(--th-accent)]/70 hover:brightness-[0.98] dark:hover:brightness-110 ${getNoteColorClass(
                    rel.color,
                  )}`}
                >
                  {(rel.is_pinned || rel.tags.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1 px-1 pb-2">
                      {rel.is_pinned && (
                        <span className="mr-0.5 inline-flex shrink-0 items-center">
                          <Pin
                            className="h-3.5 w-3.5 fill-[var(--th-warning)] text-[var(--th-warning)]"
                            aria-hidden="true"
                          />
                        </span>
                      )}
                      {rel.tags.map((t) => (
                        <span
                          key={t.id}
                          className={`rounded-full border px-2 py-0.5 text-[11px] ${
                            sharedIdSet.has(t.id)
                              ? 'border-[var(--th-border)] bg-[var(--th-subbar)] font-medium text-[var(--th-text)]'
                              : 'border-dashed border-[var(--th-border)] bg-transparent font-normal text-[var(--th-text-muted)]'
                          }`}
                        >
                          {t.name}
                        </span>
                      ))}
                    </div>
                  )}

                  {rel.content && (
                    <div className="markdown-body line-clamp-6 px-1 py-0.5 text-[var(--th-text)]">
                      <MarkdownRenderer content={rel.content} />
                    </div>
                  )}
                </button>
              )
            })}
      </div>
    </div>
  )
}
