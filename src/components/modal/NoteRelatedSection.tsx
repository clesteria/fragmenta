import { Pin, Sparkles } from 'lucide-react'
import type { Note, RelatedNote } from '../../types'
import { MarkdownRenderer } from '../MarkdownRenderer'
import { getNoteColorClass } from '../noteColors'

interface NoteRelatedSectionProps {
  relatedNotes: RelatedNote[]
  onSelectNote: (note: Note) => void
}

/**
 * 付箋詳細モーダル枠外の「関連する付箋（2ホップ関連）」エリア。
 */
export function NoteRelatedSection({
  relatedNotes,
  onSelectNote,
}: NoteRelatedSectionProps) {
  return (
    <div className="w-full px-1 pt-1">
      <div
        className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <Sparkles
          className="h-3.5 w-3.5 text-[var(--th-warning)]"
          aria-hidden="true"
        />
        <span>関連する付箋（{relatedNotes.length}件）</span>
      </div>

      {relatedNotes.length > 0 && (
        <div className="max-h-[38vh] overflow-y-auto pt-1 pr-1 pb-1">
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
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                            sharedIdSet.has(t.id)
                              ? 'border-[var(--th-accent)]/30 bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                              : 'border-[var(--th-border)] bg-[var(--th-subbar)] text-[var(--th-text)]'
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
      )}
    </div>
  )
}
