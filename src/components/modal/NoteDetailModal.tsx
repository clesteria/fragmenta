import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Edit3,
  Eye,
  Link2,
  Pin,
  Sparkles,
  Tag as TagIcon,
  Trash2,
  X,
} from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { findRelatedNotes, getExcludedNextNoteIds } from '../../domain'
import type {
  CreateNoteInput,
  Note,
  NoteColor,
  Tag,
  UpdateNoteInput,
} from '../../types'
import { NOTE_COLORS, getNoteColorClass } from '../noteColors'

interface NoteDetailModalProps {
  /** null の場合は新規作成モード、Note が渡された場合は編集モード */
  note: Note | null
  defaultTags?: Tag[]
  allNotes: Note[]
  allTags: Tag[]
  onClose: () => void
  onSelectNote: (note: Note) => void
  onCreateNote: (input: CreateNoteInput) => Promise<Note>
  onUpdateNote: (id: string, input: UpdateNoteInput) => Promise<Note>
  onDeleteNote: (id: string) => Promise<void>
}

export function NoteDetailModal({
  note,
  defaultTags = [],
  allNotes,
  allTags,
  onClose,
  onSelectNote,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
}: NoteDetailModalProps) {
  const isCreateMode = note === null

  const [title, setTitle] = useState(note?.title ?? '')
  const [content, setContent] = useState(note?.content ?? '')
  const [color, setColor] = useState<NoteColor>(note?.color ?? 'default')
  const [isPinned, setIsPinned] = useState(note?.is_pinned ?? false)
  const [nextNoteId, setNextNoteId] = useState<string | null>(
    note?.next_note_id ?? null,
  )
  const [tagNames, setTagNames] = useState<string[]>(
    note ? note.tags.map((t) => t.name) : defaultTags.map((t) => t.name),
  )

  const [isEditingBody, setIsEditingBody] = useState(isCreateMode)
  const [tagInput, setTagInput] = useState('')
  const [nextSearch, setNextSearch] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  // 表示対象付箋（または新規作成モード）が切り替わった際にフォーム状態を同期
  useEffect(() => {
    if (note) {
      setTitle(note.title)
      setContent(note.content)
      setColor(note.color ?? 'default')
      setIsPinned(note.is_pinned)
      setNextNoteId(note.next_note_id)
      setTagNames(note.tags.map((t) => t.name))
      setIsEditingBody(false)
    } else {
      setTitle('')
      setContent('')
      setColor('default')
      setIsPinned(false)
      setNextNoteId(null)
      setTagNames(defaultTags.map((t) => t.name))
      setIsEditingBody(true)
    }
    setTagInput('')
    setNextSearch('')
  }, [note, defaultTags])

  // Escapeキーで閉じる
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  // 前後の連結付箋（編集モード時）
  const prevNote = useMemo(
    () => (note ? allNotes.find((n) => n.next_note_id === note.id) ?? null : null),
    [allNotes, note],
  )
  const nextNote = useMemo(
    () => (nextNoteId ? allNotes.find((n) => n.id === nextNoteId) ?? null : null),
    [allNotes, nextNoteId],
  )

  // Next付箋の選択肢（循環参照となる自身・先祖付箋を除外、検索フィルタ対応）
  const excludedNextIds = useMemo(
    () => (note ? getExcludedNextNoteIds(note.id, allNotes) : new Set<string>()),
    [note, allNotes],
  )

  const nextCandidates = useMemo(() => {
    const q = nextSearch.trim().toLowerCase()
    return allNotes.filter((n) => {
      if (excludedNextIds.has(n.id)) return false
      if (!q) return true
      return (
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q)
      )
    })
  }, [allNotes, excludedNextIds, nextSearch])

  // 2ホップ関連付箋（編集モード時）
  const relatedNotes = useMemo(
    () => (note ? findRelatedNotes(note, allNotes) : []),
    [note, allNotes],
  )

  // タグオートコンプリート候補
  const tagSuggestions = useMemo(() => {
    const q = tagInput.trim().toLowerCase()
    if (!q) return []
    return allTags.filter(
      (t) =>
        t.name.toLowerCase().includes(q) &&
        !tagNames.some((n) => n.toLowerCase() === t.name.toLowerCase()),
    )
  }, [allTags, tagInput, tagNames])

  const persistEditChanges = async (overrides: Partial<UpdateNoteInput> = {}) => {
    if (!note) return
    setIsSaving(true)
    try {
      await onUpdateNote(note.id, {
        title,
        content,
        color,
        is_pinned: isPinned,
        next_note_id: nextNoteId,
        tagNames,
        ...overrides,
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleTogglePin = async () => {
    const next = !isPinned
    setIsPinned(next)
    if (!isCreateMode) {
      await persistEditChanges({ is_pinned: next })
    }
  }

  const handleColorChange = async (newColor: NoteColor) => {
    setColor(newColor)
    if (!isCreateMode) {
      await persistEditChanges({ color: newColor })
    }
  }

  const handleAddTag = async (rawName: string) => {
    const trimmed = rawName.trim()
    if (!trimmed) return
    if (tagNames.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      setTagInput('')
      return
    }
    const nextTags = [...tagNames, trimmed]
    setTagNames(nextTags)
    setTagInput('')
    if (!isCreateMode) {
      await persistEditChanges({ tagNames: nextTags })
    }
  }

  const handleRemoveTag = async (name: string) => {
    const nextTags = tagNames.filter((t) => t !== name)
    setTagNames(nextTags)
    if (!isCreateMode) {
      await persistEditChanges({ tagNames: nextTags })
    }
  }

  const handleNextNoteChange = async (newNextId: string) => {
    const value = newNextId === '' ? null : newNextId
    setNextNoteId(value)
    if (!isCreateMode) {
      await persistEditChanges({ next_note_id: value })
    }
  }

  const handleSaveText = async () => {
    await persistEditChanges()
    setIsEditingBody(false)
  }

  const handleCreateSubmit = async () => {
    if (!title.trim() && !content.trim()) {
      onClose()
      return
    }
    setIsSaving(true)
    try {
      await onCreateNote({
        title: title.trim(),
        content: content.trim(),
        color,
        is_pinned: isPinned,
        next_note_id: nextNoteId,
        tagNames,
      })
      onClose()
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!note) return
    await onDeleteNote(note.id)
    onClose()
  }

  const hasTextChanges =
    note !== null && (title !== note.title || content !== note.content)

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 px-2 pt-2 pb-0 backdrop-blur-[1px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className={`flex h-full w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border shadow-2xl sm:h-auto sm:max-h-[90vh] sm:rounded-2xl ${getNoteColorClass(
          color,
        )}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 px-4 py-3 sm:px-5 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-2">
            {/* ピン留めトグル */}
            <button
              type="button"
              onClick={handleTogglePin}
              title={isPinned ? 'ピン留め解除' : 'ピン留め'}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                isPinned
                  ? 'bg-[#fdf4df] text-[#986801] dark:bg-[#4a3e28] dark:text-[#e5c07b]'
                  : 'text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10'
              }`}
            >
              <Pin
                className={`h-3.5 w-3.5 ${
                  isPinned ? 'fill-[#c18401] dark:fill-[#e5c07b]' : ''
                }`}
              />
              <span>{isPinned ? 'ピン留め中' : 'ピン留め'}</span>
            </button>

            {/* 背景色パレット */}
            <div className="ml-1 flex items-center gap-1.5 sm:ml-2">
              {NOTE_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleColorChange(c.id)}
                  title={c.label}
                  className={`h-5 w-5 rounded-full border transition-transform ${c.swatchClass} ${
                    color === c.id
                      ? 'scale-110 ring-2 ring-[#4078f2] dark:ring-[#61afef]'
                      : ''
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isSaving && (
              <span className="text-xs text-[#696c77] dark:text-[#7f848e]">
                保存中...
              </span>
            )}
            {!isCreateMode && (
              <button
                type="button"
                onClick={handleDelete}
                title="付箋を削除"
                className="rounded-lg p-1.5 text-[#696c77] transition-colors hover:bg-rose-500/15 hover:text-rose-600 dark:text-[#9da5b4] dark:hover:text-[#e06c75]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              title="閉じる"
              className="rounded-lg p-1.5 text-[#696c77] transition-colors hover:bg-black/8 hover:text-[#383a42] dark:text-[#9da5b4] dark:hover:bg-white/10 dark:hover:text-[#d7dae0]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* スクロール可能なボディ＋メタデータ＋関連付箋 */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* タイトル入力 */}
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="タイトル（任意）"
            className="w-full bg-transparent text-xl font-bold text-[#383a42] placeholder:text-[#a0a1a7] focus:outline-none dark:text-[#d7dae0] dark:placeholder:text-[#5c6370]"
          />

          {/* 本文（閲覧モード / 編集モード切替） */}
          <div className="mt-3">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-medium text-[#696c77] dark:text-[#7f848e]">
                本文（Markdown）
              </span>
              <div className="flex items-center gap-2">
                {hasTextChanges && (
                  <button
                    type="button"
                    onClick={handleSaveText}
                    className="rounded-md bg-[#4078f2] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#3265d6] dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
                  >
                    変更を保存
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsEditingBody((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10"
                >
                  {isEditingBody ? (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      プレビュー
                    </>
                  ) : (
                    <>
                      <Edit3 className="h-3.5 w-3.5" />
                      編集
                    </>
                  )}
                </button>
              </div>
            </div>

            {isEditingBody ? (
              <textarea
                autoFocus
                rows={7}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Markdownで設定を記述..."
                className="w-full resize-y rounded-xl border border-[#dbdbdc] bg-white p-3.5 text-sm leading-relaxed text-[#383a42] placeholder:text-[#a0a1a7] focus:border-[#4078f2] focus:outline-none dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:placeholder:text-[#5c6370] dark:focus:border-[#61afef]"
              />
            ) : (
              <div
                onClick={() => setIsEditingBody(true)}
                className="markdown-body min-h-[110px] cursor-text rounded-xl border border-black/10 bg-white/95 p-3.5 text-[#383a42] transition-colors hover:border-[#4078f2]/50 dark:border-white/10 dark:bg-[#21252b]/95 dark:text-[#abb2bf] dark:hover:border-[#61afef]/50"
              >
                {content.trim() ? (
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {content}
                  </ReactMarkdown>
                ) : (
                  <p className="text-sm text-[#a0a1a7] dark:text-[#5c6370]">
                    クリックして本文を入力...
                  </p>
                )}
              </div>
            )}
          </div>

          {/* メタデータ設定領域 */}
          <div className="mt-6 space-y-4 border-t border-black/10 pt-4 dark:border-white/10">
            {/* タグ編集 */}
            <div>
              <div className="mb-1.5 text-xs font-semibold text-[#696c77] dark:text-[#9da5b4]">
                タグ
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {tagNames.map((name) => (
                  <span
                    key={name}
                    className="inline-flex items-center gap-1 rounded-full bg-black/8 px-2.5 py-0.5 text-xs font-medium text-[#383a42] dark:bg-white/10 dark:text-[#abb2bf]"
                  >
                    {name}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(name)}
                      className="rounded-full p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}

                <div className="relative">
                  <div className="flex items-center gap-1 rounded-full border border-[#dbdbdc] bg-white/80 px-2.5 py-0.5 dark:border-[#3e4451] dark:bg-[#21252b]/80">
                    <TagIcon className="h-3 w-3 text-[#a0a1a7] dark:text-[#5c6370]" />
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          void handleAddTag(tagInput)
                        }
                      }}
                      placeholder="タグを追加..."
                      className="w-28 bg-transparent text-xs text-[#383a42] placeholder:text-[#a0a1a7] focus:outline-none dark:text-[#abb2bf] dark:placeholder:text-[#5c6370]"
                    />
                  </div>
                  {tagSuggestions.length > 0 && (
                    <div className="absolute top-full left-0 z-10 mt-1 max-h-40 w-44 overflow-y-auto rounded-lg border border-[#dbdbdc] bg-white py-1 shadow-lg dark:border-[#3e4451] dark:bg-[#21252b]">
                      {tagSuggestions.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => handleAddTag(s.name)}
                          className="block w-full px-3 py-1 text-left text-xs text-[#383a42] hover:bg-[#e2e8f8] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                        >
                          {s.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 続きの付箋（連結リスト）設定 */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#696c77] dark:text-[#9da5b4]">
                <Link2 className="h-3.5 w-3.5" />
                <span>続きの付箋</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {prevNote && (
                  <button
                    type="button"
                    onClick={() => onSelectNote(prevNote)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#dbdbdc] bg-white/80 px-2.5 py-1.5 text-xs font-medium text-[#383a42] hover:bg-white dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:hover:bg-[#2c313c]"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    前の付箋: {prevNote.title || '無題の付箋'}
                  </button>
                )}

                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={nextSearch}
                    onChange={(e) => setNextSearch(e.target.value)}
                    placeholder="候補を絞り込み..."
                    className="w-full rounded-lg border border-[#dbdbdc] bg-white/80 px-2.5 py-1.5 text-xs text-[#383a42] placeholder:text-[#a0a1a7] focus:border-[#4078f2] focus:outline-none sm:w-36 dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:placeholder:text-[#5c6370] dark:focus:border-[#61afef]"
                  />
                  <select
                    value={nextNoteId ?? ''}
                    onChange={(e) => handleNextNoteChange(e.target.value)}
                    className="w-full min-w-0 flex-1 rounded-lg border border-[#dbdbdc] bg-white/90 px-2.5 py-1.5 text-xs text-[#383a42] focus:border-[#4078f2] focus:outline-none sm:w-auto sm:min-w-[200px] dark:border-[#3e4451] dark:bg-[#21252b] dark:text-[#abb2bf] dark:focus:border-[#61afef]"
                  >
                    <option value="">（続きを設定しない）</option>
                    {nextCandidates.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title || c.content.slice(0, 30) || c.id}
                      </option>
                    ))}
                  </select>
                </div>

                {nextNote && !isCreateMode && (
                  <button
                    type="button"
                    onClick={() => onSelectNote(nextNote)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#c18401]/40 bg-[#fdf4df] px-2.5 py-1.5 text-xs font-medium text-[#986801] hover:bg-[#faeac4] dark:border-[#e5c07b]/40 dark:bg-[#3b3325] dark:text-[#e5c07b] dark:hover:bg-[#4a3f2d]"
                  >
                    次の付箋: {nextNote.title || '無題の付箋'}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* フッター: 新規作成時はアクションボタン、編集時は2ホップ関連付箋 */}
          {isCreateMode ? (
            <div className="mt-6 flex items-center justify-end gap-2 border-t border-black/10 pt-4 dark:border-white/10">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-4 py-2 text-xs font-medium text-[#696c77] hover:bg-black/6 dark:text-[#9da5b4] dark:hover:bg-white/10"
              >
                キャンセル
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleCreateSubmit}
                className="rounded-lg bg-[#4078f2] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#3265d6] disabled:opacity-50 dark:bg-[#61afef] dark:text-[#21252b] dark:hover:bg-[#74b9f2]"
              >
                {isSaving ? '作成中...' : '付箋を作成'}
              </button>
            </div>
          ) : (
            <div className="mt-6 border-t border-black/10 pt-4 dark:border-white/10">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-[#696c77] dark:text-[#9da5b4]">
                <Sparkles className="h-3.5 w-3.5 text-[#c18401] dark:text-[#e5c07b]" />
                <span>関連する付箋（2ホップ: {relatedNotes.length}件）</span>
              </div>

              {relatedNotes.length === 0 ? (
                <p className="text-xs text-[#a0a1a7] dark:text-[#5c6370]">
                  共通のタグを持つ他の付箋はありません。
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {relatedNotes.map(({ note: rel, sharedTags }) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => onSelectNote(rel)}
                      className={`rounded-xl border p-3 text-left transition-shadow hover:shadow-sm ${getNoteColorClass(
                        rel.color,
                      )}`}
                    >
                      <div className="truncate text-xs font-semibold text-[#383a42] dark:text-[#d7dae0]">
                        {rel.title || '無題の付箋'}
                      </div>
                      {rel.content && (
                        <p className="mt-1 line-clamp-2 text-[11px] text-[#696c77] dark:text-[#9da5b4]">
                          {rel.content}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-1">
                        {sharedTags.map((t) => (
                          <span
                            key={t.id}
                            className="rounded-full bg-[#e2e8f8] px-1.5 py-0.5 text-[10px] font-medium text-[#2850a7] dark:bg-[#21252b] dark:text-[#61afef]"
                          >
                            {t.name}
                          </span>
                        ))}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
