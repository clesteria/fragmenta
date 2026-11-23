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
 * 付箋詳細モーダル枠外の「つながる付箋」操作・一覧エリア。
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
    <div className="w-full px-1 pt-1">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-xs"
        >
          <Link2 className="h-3.5 w-3.5 text-[#61afef]" aria-hidden="true" />
          <span>つながる付箋</span>
        </div>
      </div>

      {(prevNotes.length > 0 || nextNotes.length > 0) && (
        <div className="mb-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {prevNotes.map((prev) => (
            <button
              key={`prev-${prev.id}`}
              type="button"
              title="前の付箋へ移動"
              onClick={(e) => {
                e.stopPropagation()
                onSelectNote(prev)
              }}
              className={`flex items-start gap-2 rounded-sm border p-2.5 text-left text-xs shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl ${getNoteColorClass(
                prev.color,
              )}`}
            >
              <span className="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-black/8 px-1.5 py-0.5 text-[10px] font-semibold text-[#696c77] dark:bg-white/10 dark:text-[#9da5b4]">
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
              </span>
              <p className="line-clamp-2 min-w-0 flex-1 text-[#383a42] dark:text-[#abb2bf]">
                {getNoteSummary(prev.content, 60) || prev.id}
              </p>
            </button>
          ))}

          {nextNotes.map((next) => (
            <div
              key={`next-${next.id}`}
              onClick={(e) => e.stopPropagation()}
              className={`flex items-start gap-2 rounded-sm border p-2.5 text-xs shadow-lg ${getNoteColorClass(
                next.color,
              )}`}
            >
              <span className="mt-0.5 inline-flex shrink-0 items-center rounded-md bg-[#fdf4df] px-1.5 py-0.5 text-[10px] font-semibold text-[#986801] dark:bg-[#3b3325] dark:text-[#e5c07b]">
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </span>
              <button
                type="button"
                title="次の付箋へ移動"
                onClick={() => onSelectNote(next)}
                className="min-w-0 flex-1 text-left hover:underline"
              >
                <p className="line-clamp-2 text-[#383a42] dark:text-[#abb2bf]">
                  {getNoteSummary(next.content, 60) || next.id}
                </p>
              </button>
              <button
                type="button"
                onClick={() => onRemoveNextNote(next.id)}
                title="連結を解除"
                aria-label="連結を解除"
                className="shrink-0 rounded p-0.5 text-[#696c77] hover:bg-black/10 hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3"
      >
        <button
          type="button"
          disabled={isSaving}
          onClick={onCreateNextNote}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#4078f2] px-3 py-1.5 text-xs font-semibold text-white shadow-md transition-colors hover:bg-[#3265d6] disabled:opacity-45 dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>次の付箋を作成する</span>
        </button>

        <span
          aria-hidden="true"
          className="hidden h-5 w-px shrink-0 bg-white/30 sm:block"
        />

        <div className="relative min-w-0 flex-1">
          <div className="flex items-center gap-1.5 rounded-lg border border-[#dbdbdc] bg-white/95 px-2.5 py-1.5 shadow-md dark:border-[#3e4451] dark:bg-[#21252b]">
            <Search
              className="h-3.5 w-3.5 shrink-0 text-[#a0a1a7] dark:text-[#5c6370]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={nextSearch}
              onChange={(e) => onNextSearchChange(e.target.value)}
              placeholder="既存の付箋を検索して連結..."
              className="w-full bg-transparent text-base text-[#383a42] placeholder:text-[#a0a1a7] focus:outline-none md:text-xs dark:text-[#abb2bf] dark:placeholder:text-[#5c6370]"
            />
            {nextSearch && (
              <button
                type="button"
                onClick={() => onNextSearchChange('')}
                aria-label="検索をクリア"
                className="rounded p-0.5 text-[#a0a1a7] hover:text-[#383a42] dark:text-[#5c6370] dark:hover:text-[#abb2bf]"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            )}
          </div>

          {nextSearch.trim().length > 0 && (
            <div className="absolute right-0 bottom-full left-0 z-20 mb-1 max-h-48 overflow-y-auto rounded-xl border border-[#dbdbdc] bg-white py-1 shadow-xl dark:border-[#3e4451] dark:bg-[#21252b]">
              {nextCandidates.length === 0 ? (
                <div className="px-3 py-2 text-xs text-[#a0a1a7] dark:text-[#5c6370]">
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
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-[#383a42] hover:bg-[#e2e8f8] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                  >
                    <Plus
                      className="h-3 w-3 shrink-0 text-[#4078f2] dark:text-[#61afef]"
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
