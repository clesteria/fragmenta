import { Link2, Lock, LockOpen, Pin } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Note } from '../../types'
import { getNoteColorClass } from '../noteColors'

interface NoteCardProps {
  note: Note
  onClick: (note: Note) => void
  onTagClick?: (tagId: string) => void
  onTogglePin?: (note: Note) => void
  /** 連結チェーンの始点カードである場合、チェーン全体の件数を渡す */
  chainCount?: number
  /** 連結チェーンの展開状態が固定されているか */
  isChainLocked?: boolean
  /** 連結チェーンの展開固定を切り替えるハンドラ */
  onToggleChainLock?: () => void
}

export function NoteCard({
  note,
  onClick,
  onTagClick,
  onTogglePin,
  chainCount,
  isChainLocked = false,
  onToggleChainLock,
}: NoteCardProps) {
  const hasChainBadge = chainCount !== undefined && chainCount > 1

  return (
    <article
      onClick={() => onClick(note)}
      className={`group cursor-pointer rounded-xl border p-2 shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md ${getNoteColorClass(
        note.color,
      )}`}
    >
      {/* タイトル・タグ領域（付箋の背景色が反映されるエリア） */}
      <div className="px-1.5 pt-0.5 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-1.5">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onTogglePin?.(note)
              }}
              title={note.is_pinned ? 'ピン留め解除' : 'ピン留め'}
              aria-label={note.is_pinned ? 'ピン留め解除' : 'ピン留め'}
              className="mt-0.5 shrink-0 rounded p-0.5 transition-colors hover:bg-black/8 dark:hover:bg-white/10"
            >
              <Pin
                className={`h-3.5 w-3.5 transition-colors ${
                  note.is_pinned
                    ? 'fill-[#c18401] text-[#c18401] dark:fill-[#e5c07b] dark:text-[#e5c07b]'
                    : 'text-[#a0a1a7] hover:text-[#383a42] dark:text-[#5c6370] dark:hover:text-[#abb2bf]'
                }`}
              />
            </button>
            <h3 className="min-w-0 text-sm font-semibold leading-snug text-[#383a42] dark:text-[#d7dae0]">
              {note.title || (
                <span className="text-[#a0a1a7] dark:text-[#5c6370]">
                  無題の付箋
                </span>
              )}
            </h3>
          </div>

          {hasChainBadge && (
            <div className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-[#fdf4df] px-1.5 py-0.5 text-[11px] font-medium text-[#986801] dark:bg-[#3b3325] dark:text-[#e5c07b]">
              <Link2 className="h-3 w-3" />
              <span>連結（{chainCount}）</span>
              {onToggleChainLock && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggleChainLock()
                  }}
                  title={isChainLocked ? '展開の固定を解除' : '展開を固定'}
                  aria-label={isChainLocked ? '展開の固定を解除' : '展開を固定'}
                  className={`ml-0.5 rounded p-0.5 transition-colors ${
                    isChainLocked
                      ? 'bg-[#c18401]/20 text-[#7d5300] dark:bg-[#e5c07b]/25 dark:text-[#f0d399]'
                      : 'text-[#986801]/70 hover:bg-black/10 hover:text-[#986801] dark:text-[#e5c07b]/70 dark:hover:bg-white/10 dark:hover:text-[#e5c07b]'
                  }`}
                >
                  {isChainLocked ? (
                    <Lock className="h-3 w-3" />
                  ) : (
                    <LockOpen className="h-3 w-3" />
                  )}
                </button>
              )}
            </div>
          )}
        </div>

        {/* タグ一覧（タイトルのすぐ下） */}
        {note.tags.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {note.tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onTagClick?.(tag.id)
                }}
                className="rounded-full bg-black/6 px-2 py-0.5 text-[11px] font-medium text-[#383a42] transition-colors hover:bg-[#e2e8f8] hover:text-[#2850a7] dark:bg-white/8 dark:text-[#abb2bf] dark:hover:bg-[#3e4451] dark:hover:text-[#61afef]"
              >
                {tag.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 本文（付箋色に左右されない固定色枠 + Markdownレンダリング） */}
      {note.content && (
        <div className="markdown-body line-clamp-12 rounded-lg border border-black/8 bg-white/95 px-3 py-2 text-[#383a42] dark:border-white/8 dark:bg-[#21252b]/95 dark:text-[#abb2bf]">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>
            {note.content}
          </ReactMarkdown>
        </div>
      )}
    </article>
  )
}
