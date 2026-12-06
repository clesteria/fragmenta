import { useCallback, useMemo, useState } from 'react'
import {
  Ban,
  Check,
  FolderX,
  Image as ImageIcon,
  ImageOff,
  Layers,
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
import { DialogShell } from '../ui/DialogShell'
import { FieldInput } from '../ui/FieldInput'
import { IconButton } from '../ui/IconButton'
import { ModalOverlay } from '../ui/ModalOverlay'
import { StatusBanner } from '../ui/StatusBanner'
import { TriStateChip, type TriStateChipMode } from '../ui/TriStateChip'
import { NOTE_COLORS } from '../noteColors'
import { ConfirmDialog } from './ConfirmDialog'

function resolveTriStateMode(
  isIncluded: boolean,
  isExcluded: boolean,
): TriStateChipMode {
  if (isIncluded) return 'include'
  if (isExcluded) return 'exclude'
  return 'none'
}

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

  const toggleUntaggedState = () => {
    if (!conditions.untaggedOnly && !conditions.excludeUntagged) {
      setConditions((prev) => ({
        ...prev,
        untaggedOnly: true,
        excludeUntagged: false,
      }))
    } else if (conditions.untaggedOnly) {
      setConditions((prev) => ({
        ...prev,
        untaggedOnly: false,
        excludeUntagged: true,
      }))
    } else {
      setConditions((prev) => ({
        ...prev,
        untaggedOnly: false,
        excludeUntagged: false,
      }))
    }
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
      <DialogShell
        ariaLabel={mode === 'create' ? '新しいデッキを作成' : 'デッキを編集'}
        size="lg"
        surface="bg"
        scrollable
        className="max-h-[88dvh]"
      >
        {/* ヘッダー */}
        <div className="flex shrink-0 items-center justify-between border-b border-th-border px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-th-accent" aria-hidden="true" />
            <h3 className="text-sm font-bold text-th-text">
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
            <StatusBanner variant="danger">{formError}</StatusBanner>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-th-text">
              デッキ名 <span className="text-th-danger">*</span>
            </label>
            <FieldInput
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例: 未整理TODO"
              autoFocus
              disabled={isSubmitting}
              className="px-3 md:text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-th-text">
              検索キーワード
            </label>
            <FieldInput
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
              className="px-3 md:text-sm"
            />
          </div>

          {/* 共通操作ガイド */}
          <div className="space-y-4 border-t border-th-border pt-3">
            <p className="text-2xs text-th-text-muted">
              各条件はクリックで「含む → 除外 → 解除」を切り替えられます
            </p>

            {/* 未分類・他デッキ・タグ条件 */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-th-text">
                未分類・他デッキ・タグ
              </span>

              <div className="flex flex-wrap gap-1.5">
                {/* 未分類（3状態トグルチップ） */}
                <TriStateChip
                  mode={resolveTriStateMode(
                    Boolean(conditions.untaggedOnly),
                    Boolean(conditions.excludeUntagged),
                  )}
                  disabled={isSubmitting}
                  onClick={toggleUntaggedState}
                >
                  <FolderX className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>未分類</span>
                </TriStateChip>

                {/* 他デッキ */}
                {allDecks.map((candidate) => {
                  const isRisk = circularRiskIds.has(candidate.id)
                  const isInc = (conditions.includedDeckIds ?? []).includes(
                    candidate.id,
                  )
                  const isExc = (conditions.excludedDeckIds ?? []).includes(
                    candidate.id,
                  )
                  const disabledTitle = isRisk
                    ? candidate.id === deck?.id
                      ? '編集中のデッキ自身は選択できません'
                      : '循環参照になるため選択できません'
                    : undefined
                  return (
                    <TriStateChip
                      key={`deck:${candidate.id}`}
                      mode={resolveTriStateMode(isInc, isExc)}
                      disabled={isSubmitting || isRisk}
                      mutedDisabled={isRisk}
                      title={disabledTitle}
                      onClick={() => toggleDeckRefState(candidate.id)}
                    >
                      <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                      <span>{candidate.name}</span>
                    </TriStateChip>
                  )
                })}

                {/* タグ */}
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
                    <TriStateChip
                      key={`tag:${key}`}
                      mode={resolveTriStateMode(isInc, isExc)}
                      disabled={isSubmitting}
                      onClick={() => toggleTagState(tagName)}
                    >
                      {isExc && <Ban className="h-3 w-3" aria-hidden="true" />}
                      <span>{tagName}</span>
                    </TriStateChip>
                  )
                })}
              </div>
            </div>

            {/* 画像・カラー条件 */}
            <div className="grid grid-cols-[auto_1fr] gap-4">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-th-text">
                  画像
                </span>
                <div className="flex flex-col gap-1.5">
                  {(
                    [
                      {
                        mode: 'with_image',
                        label: '画像あり',
                        Icon: ImageIcon,
                      },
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
                      <TriStateChip
                        key={m}
                        mode={resolveTriStateMode(isInc, isExc)}
                        disabled={isSubmitting}
                        onClick={() => toggleMediaState(m)}
                        className="gap-1.5 px-2.5 py-1 whitespace-nowrap"
                      >
                        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{label}</span>
                      </TriStateChip>
                    )
                  })}
                </div>
              </div>

              <div className="min-w-0">
                <span className="mb-1.5 block text-xs font-medium text-th-text">
                  カラー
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
                      <TriStateChip
                        key={colorOption.id}
                        mode={resolveTriStateMode(isInc, isExc)}
                        disabled={isSubmitting}
                        onClick={() => toggleColorState(colorOption.id)}
                        className="text-2xs"
                      >
                        <span
                          className={`h-2.5 w-2.5 rounded-full border ${colorOption.swatchClass}`}
                          aria-hidden="true"
                        />
                        <span>{colorOption.label}</span>
                      </TriStateChip>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </form>
      </DialogShell>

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
