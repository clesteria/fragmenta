import { ArrowLeft, ArrowRight, Link2, Plus, Search, X } from 'lucide-react'
import { getNoteSummary } from '../../domain'
import type { Note } from '../../types'
import { getNoteColorClass } from '../noteColors'

interface NoteLinksSectionProps {
  prevNotes: Note[]
  nextNotes: Note[]
  nextCandidates: Note[]
  nextSearch: string
  isSaving: boolean
  onNextSearchChange: (value: string) => void
  onSelectNote: (note: Note) => void
  onCreateNextNote: () => void
  onAddNextNote: (nextId: string) => void
  onRemoveNextNote: (nextId: string) => void
}

/**
 * 付箋作成・編集モーダル枠内の「つながる付箋」操作・一覧エリア。
 */
export function NoteLinksSection({
  prevNotes,
  nextNotes,
  nextCandidates,
  nextSearch,
  isSaving,
  onNextSearchChange,
  onSelectNote,
  onCreateNextNote,
  onAddNextNote,
  onRemoveNextNote,
}: NoteLinksSectionProps) {
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--th-text-muted)]">
        <Link2
          className="h-3.5 w-3.5 text-[var(--th-accent)]"
          aria-hidden="true"
        />
        <span>つながる付箋</span>
      </div>

      {(prevNotes.length > 0 || nextNotes.length > 0) && (
        <div className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {prevNotes.map((prev) => (
            <button
              key={`prev-${prev.id}`}
              type="button"
              title="前の付箋へ移動"
              onClick={() => onSelectNote(prev)}
              className={`flex items-start gap-2 rounded-sm border p-2.5 text-left text-xs shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-sm ${getNoteColorClass(
                prev.color,
              )}`}
            >
              <span className="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-black/8 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--th-text-muted)] dark:bg-[var(--th-surface)]/10">
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              </span>
              <p className="line-clamp-2 min-w-0 flex-1 text-[var(--th-text)]">
                {getNoteSummary(prev.content, 60) || prev.id}
              </p>
            </button>
          ))}

          {nextNotes.map((next) => (
            <div
              key={`next-${next.id}`}
              className={`flex items-start gap-2 rounded-sm border p-2.5 text-xs shadow-xs ${getNoteColorClass(
                next.color,
              )}`}
            >
              <span className="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-[var(--th-warning-soft)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--th-warning-text)]">
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </span>
              <button
                type="button"
                title="次の付箋へ移動"
                onClick={() => onSelectNote(next)}
                className="min-w-0 flex-1 text-left hover:underline"
              >
                <p className="line-clamp-2 text-[var(--th-text)]">
                  {getNoteSummary(next.content, 60) || next.id}
                </p>
              </button>
              <button
                type="button"
                onClick={() => onRemoveNextNote(next.id)}
                title="連結を解除"
                aria-label="連結を解除"
                className="shrink-0 rounded p-0.5 text-[var(--th-text-muted)] hover:bg-black/10 hover:text-[var(--th-text)] dark:hover:bg-[var(--th-surface)]/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
        <button
          type="button"
          disabled={isSaving}
          onClick={onCreateNextNote}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[var(--th-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--th-on-accent)] shadow-xs transition-colors hover:bg-[var(--th-accent-hover)] disabled:opacity-45"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>次の付箋を作成する</span>
        </button>

        <span
          aria-hidden="true"
          className="hidden h-5 w-px shrink-0 bg-black/10 sm:block dark:bg-[var(--th-surface)]/10"
        />

        <div className="relative min-w-0 flex-1">
          <div className="flex items-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)]/80 px-2.5 py-1.5">
            <Search
              className="h-3.5 w-3.5 shrink-0 text-[var(--th-text-subtle)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={nextSearch}
              onChange={(e) => onNextSearchChange(e.target.value)}
              placeholder="既存の付箋を検索して連結..."
              className="w-full bg-transparent text-base text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:outline-none md:text-xs"
            />
            {nextSearch && (
              <button
                type="button"
                onClick={() => onNextSearchChange('')}
                aria-label="検索をクリア"
                className="rounded p-0.5 text-[var(--th-text-subtle)] hover:text-[var(--th-text)]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          {nextSearch.trim().length > 0 && (
            <div className="absolute right-0 bottom-full left-0 z-20 mb-1 max-h-48 overflow-y-auto rounded-xl border border-[var(--th-border)] bg-[var(--th-surface)] py-1 shadow-xl">
              {nextCandidates.length === 0 ? (
                <div className="px-3 py-2 text-xs text-[var(--th-text-subtle)]">
                  該当する付箋はありません
                </div>
              ) : (
                nextCandidates.slice(0, 8).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onAddNextNote(c.id)
                      onNextSearchChange('')
                    }}
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[var(--th-text)] hover:bg-[var(--th-accent-soft)]"
                  >
                    <Plus
                      className="h-3 w-3 shrink-0 text-[var(--th-accent)]"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {getNoteSummary(c.content, 48) || c.id}
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
