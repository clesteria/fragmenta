import { useCallback, useMemo, useState } from 'react'
import {
  Ban,
  Check,
  Image as ImageIcon,
  ImageOff,
  Layers,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import {
  getCircularRiskDeckIds,
  getReferencingDecks,
  validateDeckLinks,
  type MediaFilter,
} from '../../domain'
import { useModalEscape, useModalSubmitShortcut } from '../../hooks'
import type { Deck, DeckConditions, NoteColor, Tag } from '../../types'
import { IconButton } from '../ui/IconButton'
import { ModalOverlay } from '../ui/ModalOverlay'
import { NOTE_COLORS } from '../noteColors'
import { ConfirmDialog } from './ConfirmDialog'

interface DeckModalProps {
  mode: 'create' | 'edit'
  deck?: Deck
  allDecks: Deck[]
  availableTags: Tag[]
  onSubmit: (input: {
    id?: string
    name: string
    conditions: DeckConditions
  }) => Promise<void>
  onDelete?: (deckId: string) => Promise<void>
  onClose: () => void
}

const EMPTY_CONDITIONS: DeckConditions = {
  includedTagNames: [],
  excludedTagNames: [],
  untaggedOnly: false,
  excludeUntagged: false,
  searchQuery: '',
  mediaFilter: null,
  excludedMediaFilter: null,
  selectedColors: [],
  excludedColors: [],
  includedDeckIds: [],
  excludedDeckIds: [],
}

function normalizeConditionsSnapshot(c: DeckConditions): DeckConditions {
  return {
    includedTagNames: [...(c.includedTagNames ?? [])],
    excludedTagNames: [...(c.excludedTagNames ?? [])],
    untaggedOnly: Boolean(c.untaggedOnly),
    excludeUntagged: Boolean(c.excludeUntagged) && !c.untaggedOnly,
    searchQuery: c.searchQuery ?? '',
    mediaFilter: c.mediaFilter ?? null,
    excludedMediaFilter: c.excludedMediaFilter ?? null,
    selectedColors: [...(c.selectedColors ?? [])],
    excludedColors: [...(c.excludedColors ?? [])],
    includedDeckIds: [...(c.includedDeckIds ?? [])],
    excludedDeckIds: [...(c.excludedDeckIds ?? [])],
  }
}

/**
 * デッキの作成・名称変更・条件編集・他デッキ参照設定用モーダル。
 */
export function DeckModal({
  mode,
  deck,
  allDecks,
  availableTags,
  onSubmit,
  onDelete,
  onClose,
}: DeckModalProps) {
  const initialName = mode === 'edit' && deck ? deck.name : ''
  const initialConditions = useMemo(
    () =>
      mode === 'edit' && deck
        ? normalizeConditionsSnapshot(deck.conditions)
        : normalizeConditionsSnapshot(EMPTY_CONDITIONS),
    [mode, deck],
  )

  const [name, setName] = useState(initialName)
  const [conditions, setConditions] =
    useState<DeckConditions>(initialConditions)
  const [customTagInput, setCustomTagInput] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false)

  const currentDeckId = mode === 'edit' && deck ? deck.id : '__new_deck__'

  const circularRiskIds = useMemo(
    () =>
      mode === 'edit' && deck
        ? getCircularRiskDeckIds(deck.id, allDecks)
        : new Set<string>(),
    [mode, deck, allDecks],
  )

  const referencingDecks = useMemo(
    () =>
      mode === 'edit' && deck ? getReferencingDecks(allDecks, deck.id) : [],
    [mode, deck, allDecks],
  )

  // 既存タグと、条件に保存済みの全タグ名を統合して表示する
  const allTagNames = useMemo(() => {
    const seen = new Set<string>()
    const result: string[] = []
    const pushName = (raw: string) => {
      const trimmed = raw.trim()
      const key = trimmed.toLowerCase()
      if (trimmed && !seen.has(key)) {
        seen.add(key)
        result.push(trimmed)
      }
    }
    for (const tag of availableTags) pushName(tag.name)
    for (const n of conditions.includedTagNames) pushName(n)
    for (const n of conditions.excludedTagNames) pushName(n)
    return result.sort((a, b) => a.localeCompare(b, 'ja'))
  }, [availableTags, conditions.includedTagNames, conditions.excludedTagNames])

  const isDirty = useMemo(() => {
    if (name !== initialName) return true
    return (
      JSON.stringify(normalizeConditionsSnapshot(conditions)) !==
      JSON.stringify(initialConditions)
    )
  }, [name, initialName, conditions, initialConditions])

  const canSubmit =
    (mode === 'create' || isDirty) && !isSubmitting && name.trim().length > 0

  const attemptClose = useCallback(() => {
    if (isSubmitting) return
    if (!isDirty) {
      onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }, [isSubmitting, isDirty, onClose])

  useModalEscape({ onEscape: attemptClose })

  const toggleTagState = (tagName: string) => {
    const key = tagName.trim().toLowerCase()
    const isInc = conditions.includedTagNames.some(
      (n) => n.trim().toLowerCase() === key,
    )
    const isExc = conditions.excludedTagNames.some(
      (n) => n.trim().toLowerCase() === key,
    )

    if (!isInc && !isExc) {
      setConditions((prev) => ({
        ...prev,
        untaggedOnly: false,
        includedTagNames: [...prev.includedTagNames, tagName],
      }))
    } else if (isInc) {
      setConditions((prev) => ({
        ...prev,
        includedTagNames: prev.includedTagNames.filter(
          (n) => n.trim().toLowerCase() !== key,
        ),
        excludedTagNames: [...prev.excludedTagNames, tagName],
      }))
    } else {
      setConditions((prev) => ({
        ...prev,
        excludedTagNames: prev.excludedTagNames.filter(
          (n) => n.trim().toLowerCase() !== key,
        ),
      }))
    }
  }

  const handleAddCustomTag = () => {
    const trimmed = customTagInput.trim()
    if (!trimmed) return
    const key = trimmed.toLowerCase()
    const existsInIncluded = conditions.includedTagNames.some(
      (n) => n.trim().toLowerCase() === key,
    )
    if (!existsInIncluded) {
      setConditions((prev) => ({
        ...prev,
        untaggedOnly: false,
        includedTagNames: [...prev.includedTagNames, trimmed],
        excludedTagNames: prev.excludedTagNames.filter(
          (n) => n.trim().toLowerCase() !== key,
        ),
      }))
    }
    setCustomTagInput('')
  }

  const toggleMediaState = (modeVal: MediaFilter) => {
    const isInc = conditions.mediaFilter === modeVal
    const isExc = conditions.excludedMediaFilter === modeVal
    if (!isInc && !isExc) {
      setConditions((prev) => ({ ...prev, mediaFilter: modeVal }))
    } else if (isInc) {
      setConditions((prev) => ({
        ...prev,
        mediaFilter: null,
        excludedMediaFilter: modeVal,
      }))
    } else {
      setConditions((prev) => ({ ...prev, excludedMediaFilter: null }))
    }
  }

  const toggleColorState = (color: NoteColor) => {
    const incList = conditions.selectedColors ?? []
    const excList = conditions.excludedColors ?? []
    const isInc = incList.includes(color)
    const isExc = excList.includes(color)
    if (!isInc && !isExc) {
      setConditions((prev) => ({
        ...prev,
        selectedColors: [...incList, color],
      }))
    } else if (isInc) {
      setConditions((prev) => ({
        ...prev,
        selectedColors: incList.filter((c) => c !== color),
        excludedColors: [...excList, color],
      }))
    } else {
      setConditions((prev) => ({
        ...prev,
        excludedColors: excList.filter((c) => c !== color),
      }))
    }
  }

  const toggleDeckRefState = (targetId: string) => {
    if (circularRiskIds.has(targetId)) return
    const incList = conditions.includedDeckIds ?? []
    const excList = conditions.excludedDeckIds ?? []
    const isInc = incList.includes(targetId)
    const isExc = excList.includes(targetId)
    if (!isInc && !isExc) {
      setConditions((prev) => ({
        ...prev,
        includedDeckIds: [...incList, targetId],
      }))
    } else if (isInc) {
      setConditions((prev) => ({
        ...prev,
        includedDeckIds: incList.filter((id) => id !== targetId),
        excludedDeckIds: [...excList, targetId],
      }))
    } else {
      setConditions((prev) => ({
        ...prev,
        excludedDeckIds: excList.filter((id) => id !== targetId),
      }))
    }
  }

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!canSubmit) return
    setFormError(null)
    const trimmedName = name.trim()
    if (!trimmedName) {
      setFormError('デッキ名を入力してください')
      return
    }

    try {
      validateDeckLinks(
        currentDeckId,
        conditions.includedDeckIds ?? [],
        conditions.excludedDeckIds ?? [],
        allDecks,
      )
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'デッキの参照設定が不正です',
      )
      return
    }

    setIsSubmitting(true)
    try {
      const cleanedConditions: DeckConditions = {
        includedTagNames: conditions.untaggedOnly
          ? []
          : conditions.includedTagNames,
        excludedTagNames: conditions.excludedTagNames,
        untaggedOnly: conditions.untaggedOnly,
        ...(conditions.excludeUntagged && !conditions.untaggedOnly
          ? { excludeUntagged: true }
          : {}),
        searchQuery: conditions.searchQuery,
        ...(conditions.mediaFilter
          ? { mediaFilter: conditions.mediaFilter }
          : {}),
        ...(conditions.excludedMediaFilter
          ? { excludedMediaFilter: conditions.excludedMediaFilter }
          : {}),
        ...(conditions.selectedColors && conditions.selectedColors.length > 0
          ? { selectedColors: conditions.selectedColors }
          : {}),
        ...(conditions.excludedColors && conditions.excludedColors.length > 0
          ? { excludedColors: conditions.excludedColors }
          : {}),
        ...(conditions.includedDeckIds && conditions.includedDeckIds.length > 0
          ? { includedDeckIds: conditions.includedDeckIds }
          : {}),
        ...(conditions.excludedDeckIds && conditions.excludedDeckIds.length > 0
          ? { excludedDeckIds: conditions.excludedDeckIds }
          : {}),
      }

      await onSubmit({
        ...(mode === 'edit' && deck ? { id: deck.id } : {}),
        name: trimmedName,
        conditions: cleanedConditions,
      })
      onClose()
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'デッキの保存に失敗しました',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  useModalSubmitShortcut({
    enabled: canSubmit && !isConfirmingDiscard && !isConfirmingDelete,
    onSubmit: () => void handleSubmit(),
  })

  const handleConfirmDelete = async () => {
    if (mode !== 'edit' || !deck || !onDelete || isSubmitting) return
    setIsSubmitting(true)
    try {
      await onDelete(deck.id)
      onClose()
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <ModalOverlay onClose={attemptClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={mode === 'create' ? '新しいデッキを作成' : 'デッキを編集'}
        className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--th-border)] bg-[var(--th-bg)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* ヘッダー */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--th-border)] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Layers
              className="h-4 w-4 text-[var(--th-accent)]"
              aria-hidden="true"
            />
            <h3 className="text-sm font-bold text-[var(--th-text)]">
              {mode === 'create' ? '新しいデッキを作成' : 'デッキを編集'}
            </h3>
          </div>
          <div className="flex items-center gap-1.5">
            {mode === 'edit' && onDelete && (
              <IconButton
                variant="danger"
                disabled={isSubmitting}
                onClick={() => setIsConfirmingDelete(true)}
                label="このデッキを削除"
                icon={<Trash2 className="h-4.5 w-4.5" aria-hidden="true" />}
              />
            )}
            <IconButton
              variant="primary"
              disabled={!canSubmit}
              active={canSubmit}
              onClick={() => void handleSubmit()}
              label={mode === 'create' ? 'デッキを作成' : '変更を保存'}
              icon={<Check className="h-4.5 w-4.5" aria-hidden="true" />}
            />
            <IconButton
              disabled={isSubmitting}
              onClick={attemptClose}
              title="破棄して閉じる"
              label="閉じる"
              icon={<X className="h-4.5 w-4.5" aria-hidden="true" />}
            />
          </div>
        </div>

        {/* 本体フォーム */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="flex-1 space-y-4 overflow-y-auto p-5"
        >
          {formError && (
            <div className="rounded-lg border border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] px-3 py-2 text-xs text-[var(--th-danger-text)]">
              {formError}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--th-text)]">
              デッキ名 <span className="text-[var(--th-danger)]">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例: 未整理TODO"
              autoFocus
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-1.5 text-base text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:border-[var(--th-accent)] focus:outline-none md:text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-[var(--th-text)]">
              検索キーワード
            </label>
            <input
              type="text"
              value={conditions.searchQuery}
              onChange={(e) =>
                setConditions((prev) => ({
                  ...prev,
                  searchQuery: e.target.value,
                }))
              }
              placeholder="本文に含まれる語（先頭 - で除外）"
              disabled={isSubmitting}
              className="w-full rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-3 py-1.5 text-base text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:border-[var(--th-accent)] focus:outline-none md:text-sm"
            />
          </div>

          {/* タグ条件 */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[var(--th-text)]">
                タグ条件（クリックで 含む → 除外 → 解除）
              </span>
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--th-text-muted)]">
                  <input
                    type="checkbox"
                    checked={conditions.untaggedOnly}
                    onChange={(e) =>
                      setConditions((prev) => ({
                        ...prev,
                        untaggedOnly: e.target.checked,
                        ...(e.target.checked ? { excludeUntagged: false } : {}),
                      }))
                    }
                    className="rounded border-[var(--th-border)]"
                  />
                  <span>未分類のみ</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[var(--th-text-muted)]">
                  <input
                    type="checkbox"
                    checked={Boolean(conditions.excludeUntagged)}
                    onChange={(e) =>
                      setConditions((prev) => ({
                        ...prev,
                        excludeUntagged: e.target.checked,
                        ...(e.target.checked ? { untaggedOnly: false } : {}),
                      }))
                    }
                    className="rounded border-[var(--th-border)]"
                  />
                  <span>未分類を除外</span>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {allTagNames.map((tagName) => {
                const key = tagName.trim().toLowerCase()
                const isInc =
                  !conditions.untaggedOnly &&
                  conditions.includedTagNames.some(
                    (n) => n.trim().toLowerCase() === key,
                  )
                const isExc = conditions.excludedTagNames.some(
                  (n) => n.trim().toLowerCase() === key,
                )
                return (
                  <button
                    key={key}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => toggleTagState(tagName)}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium transition-colors ${
                      isInc
                        ? 'border-[var(--th-accent)]/30 bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                        : isExc
                          ? 'border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)] line-through'
                          : 'border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text-muted)] hover:text-[var(--th-text)]'
                    }`}
                  >
                    {isExc && <Ban className="h-3 w-3" aria-hidden="true" />}
                    <span>{tagName}</span>
                  </button>
                )
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={customTagInput}
                onChange={(e) => setCustomTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddCustomTag()
                  }
                }}
                placeholder="一覧にないタグ名を追加"
                disabled={isSubmitting}
                className="min-w-0 flex-1 rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1 text-xs text-[var(--th-text)] placeholder:text-[var(--th-text-subtle)] focus:border-[var(--th-accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddCustomTag}
                disabled={isSubmitting || !customTagInput.trim()}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] px-2.5 py-1 text-xs font-medium text-[var(--th-text)] hover:bg-black/5 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>追加</span>
              </button>
            </div>
          </div>

          {/* 画像・カラー条件 */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-[var(--th-text)]">
                画像（含む / 除外）
              </span>
              <div className="flex gap-1.5">
                {(
                  [
                    { mode: 'with_image', label: '画像あり', Icon: ImageIcon },
                    {
                      mode: 'without_image',
                      label: '画像なし',
                      Icon: ImageOff,
                    },
                  ] as const
                ).map(({ mode: m, label, Icon }) => {
                  const isInc = conditions.mediaFilter === m
                  const isExc = conditions.excludedMediaFilter === m
                  return (
                    <button
                      key={m}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => toggleMediaState(m)}
                      className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                        isInc
                          ? 'border-[var(--th-accent)]/30 bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                          : isExc
                            ? 'border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)] line-through'
                            : 'border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text-muted)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-medium text-[var(--th-text)]">
                カラー（含む / 除外）
              </span>
              <div className="flex flex-wrap gap-1.5">
                {NOTE_COLORS.map((colorOption) => {
                  const isInc = (conditions.selectedColors ?? []).includes(
                    colorOption.id,
                  )
                  const isExc = (conditions.excludedColors ?? []).includes(
                    colorOption.id,
                  )
                  return (
                    <button
                      key={colorOption.id}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => toggleColorState(colorOption.id)}
                      title={`${colorOption.label}（クリックで 含む → 除外 → 解除）`}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        isInc
                          ? 'border-[var(--th-accent)]/40 bg-[var(--th-accent-soft)] text-[var(--th-accent-text)]'
                          : isExc
                            ? 'border-[var(--th-danger-border)] bg-[var(--th-danger-soft)] text-[var(--th-danger-text)] line-through'
                            : 'border-[var(--th-border)] bg-[var(--th-surface)] text-[var(--th-text-muted)]'
                      }`}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full border ${colorOption.swatchClass}`}
                        aria-hidden="true"
                      />
                      <span>{colorOption.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* 他デッキ参照条件 */}
          {allDecks.length > 0 && (
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[var(--th-text)]">
                他のデッキを条件に含める / 除外する
              </span>
              <div className="max-h-36 space-y-1 overflow-y-auto rounded-lg border border-[var(--th-border)] bg-[var(--th-surface)] p-2">
                {allDecks.map((candidate) => {
                  const isRisk = circularRiskIds.has(candidate.id)
                  const isInc = (conditions.includedDeckIds ?? []).includes(
                    candidate.id,
                  )
                  const isExc = (conditions.excludedDeckIds ?? []).includes(
                    candidate.id,
                  )
                  return (
                    <button
                      key={candidate.id}
                      type="button"
                      disabled={isSubmitting || isRisk}
                      onClick={() => toggleDeckRefState(candidate.id)}
                      className={`flex w-full items-center justify-between rounded-md px-2.5 py-1 text-left text-xs transition-colors ${
                        isRisk
                          ? 'cursor-not-allowed text-[var(--th-text-subtle)] opacity-55'
                          : isInc
                            ? 'bg-[var(--th-accent-soft)] font-medium text-[var(--th-accent-text)]'
                            : isExc
                              ? 'bg-[var(--th-danger-soft)] font-medium text-[var(--th-danger-text)]'
                              : 'text-[var(--th-text)] hover:bg-black/5 dark:hover:bg-white/5'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {isExc ? (
                          <Ban
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Layers
                            className="h-3.5 w-3.5 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className={isExc ? 'line-through' : ''}>
                          {candidate.name}
                        </span>
                      </span>
                      <span className="ml-2 shrink-0 text-[11px]">
                        {isRisk
                          ? candidate.id === deck?.id
                            ? '編集中'
                            : '循環参照のため不可'
                          : isInc
                            ? '含む'
                            : isExc
                              ? '除外'
                              : '未指定'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </form>
      </div>

      {isConfirmingDiscard && (
        <ConfirmDialog
          title="変更を破棄しますか？"
          description="保存されていないデッキの変更内容は失われます。"
          confirmLabel="破棄する"
          onConfirm={onClose}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      )}

      {isConfirmingDelete && deck && (
        <ConfirmDialog
          title={`デッキ「${deck.name}」を削除しますか？`}
          description={
            referencingDecks.length > 0
              ? `このデッキは以下の他デッキから参照されているため、条件からも自動的に除去されます（${referencingDecks.map((d) => d.name).join(' / ')}）。`
              : '保存済みの検索条件のみ削除されます（付箋本体は削除されません）。'
          }
          isSubmitting={isSubmitting}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setIsConfirmingDelete(false)}
        />
      )}
    </ModalOverlay>
  )
}
