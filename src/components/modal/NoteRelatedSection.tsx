import { Pin, Sparkles } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Note, RelatedNote } from '../../types'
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
        <Sparkles className="h-3.5 w-3.5 text-[#e5c07b]" aria-hidden="true" />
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
                  className={`flex flex-col items-stretch justify-start rounded-xl border p-2 text-left shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl ${getNoteColorClass(
                    rel.color,
                  )}`}
                >
                  {(rel.is_pinned || rel.tags.length > 0) && (
                    <div className="flex flex-wrap items-center gap-1 px-1.5 pt-0.5 pb-2">
                      {rel.is_pinned && (
                        <span className="mr-0.5 inline-flex shrink-0 items-center">
                          <Pin
                            className="h-3.5 w-3.5 fill-[#c18401] text-[#c18401] dark:fill-[#e5c07b] dark:text-[#e5c07b]"
                            aria-hidden="true"
                          />
                        </span>
                      )}
                      {rel.tags.map((t) => (
                        <span
                          key={t.id}
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            sharedIdSet.has(t.id)
                              ? 'bg-[#e2e8f8] text-[#2850a7] dark:bg-[#2c313c] dark:text-[#61afef]'
                              : 'bg-black/6 text-[#383a42] dark:bg-white/8 dark:text-[#abb2bf]'
                          }`}
                        >
                          {t.name}
                        </span>
                      ))}
                    </div>
                  )}

                  {rel.content && (
                    <div className="markdown-body line-clamp-6 rounded-lg border border-black/8 bg-white/95 px-2.5 py-2 text-[#383a42] dark:border-white/8 dark:bg-[#21252b]/95 dark:text-[#abb2bf]">
                      <ReactMarkdown remarkPlugins={[remarkGfm]}>
                        {rel.content}
                      </ReactMarkdown>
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
