import { X } from 'lucide-react'
import type { Tag } from '../../types'
import { TagIcon } from '../ui/TagIcon'

interface NoteTagEditorProps {
  tagInput: string
  tagSuggestions: Tag[]
  tagNames: string[]
  onTagInputChange: (value: string) => void
  onAddTag: (rawName: string) => void
  onRemoveTag: (name: string) => void
}

/**
 * 付箋詳細モーダルのタグ編集セクション（入力補完・確定済みタグ一覧）。
 */
export function NoteTagEditor({
  tagInput,
  tagSuggestions,
  tagNames,
  onTagInputChange,
  onAddTag,
  onRemoveTag,
}: NoteTagEditorProps) {
  return (
    <div>
      <div className="mb-1.5 text-xs font-semibold text-[var(--th-text-muted)]">
        タグ
      </div>
      <div className="space-y-2">
        {/* 1段目: タグ入力欄 */}
        <div className="relative w-full sm:w-56">
          <div className="flex items-center gap-1.5 rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)]/80 px-2.5 py-1.5">
            <TagIcon
              className="h-3.5 w-3.5 shrink-0 text-[var(--th-text-subtle)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={tagInput}
              onChange={(e) => onTagInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === 'Enter' &&
                  !e.nativeEvent.isComposing &&
                  e.keyCode !== 229
                ) {
                  e.preventDefault()
                  onAddTag(tagInput)
                }
              }}
              placeholder="タグを追加..."
              className="w-full bg-transparent text-base text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:outline-none md:text-xs"
            />
          </div>
          {tagSuggestions.length > 0 && (
            <div className="absolute top-full left-0 z-10 mt-1 max-h-40 w-full overflow-y-auto rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] py-1 shadow-lg">
              {tagSuggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onAddTag(s.name)}
                  className="block w-full px-3 py-1 text-left text-xs text-[var(--th-text)] hover:bg-[var(--th-accent-soft)]"
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 2段目: 確定済みタグ一覧 */}
        {tagNames.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {tagNames.map((name) => (
              <span
                key={name}
                className="inline-flex items-center gap-1 rounded-full border border-[var(--th-border)] bg-[var(--th-subbar)] px-2.5 py-0.5 text-xs font-medium text-[var(--th-text)]"
              >
                {name}
                <button
                  type="button"
                  onClick={() => onRemoveTag(name)}
                  aria-label={`${name}を削除`}
                  className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-[var(--th-surface)]/10"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
