import {
  createMemo,
  createSignal,
  createUniqueId,
  For,
  Show,
  untrack,
} from 'solid-js'
import {
  Ban,
  Check,
  FolderX,
  Image as ImageIcon,
  Layers,
  Link2,
  Pin,
  Trash2,
} from '@lucide/solid'
import {
  getCircularRiskDeckIds,
  getReferencingDecks,
  resolveLocalizedErrorMessage,
  validateDeckLinks,
} from '../../domain'
import {
  DEFAULT_LOCALE,
  getLocalizedText,
  type Locale,
} from '../../domain/i18n'
import { useModalEscape, useModalSubmitShortcut } from '../../hooks'
import type {
  ShowToastOptions,
  ToastVariant,
} from '../../hooks/notificationUtils'
import type { Deck, DeckConditions, NoteColor, Tag } from '../../types'
import { DialogShell } from '../ui/DialogShell'
import { FieldInput } from '../ui/FieldInput'
import { IconButton } from '../ui/IconButton'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { TriStateChip, type TriStateChipMode } from '../ui/TriStateChip'
import { CARD_COLORS } from '../cardColors'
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
  locale?: Locale
  onShowToast: (
    message: string,
    variant?: ToastVariant,
    options?: ShowToastOptions,
  ) => void
  mode: 'create' | 'edit'
  deck?: Deck
  initialConditions?: DeckConditions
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
  pinnedOnly: false,
  excludePinned: false,
  chainedOnly: false,
  excludeChained: false,
  searchQuery: '',
  mediaFilter: null,
  excludedMediaFilter: null,
  selectedColors: [],
  excludedColors: [],
  includedDeckIds: [],
  excludedDeckIds: [],
}

function normalizeConditionsSnapshot(c: DeckConditions): DeckConditions {
  let mediaFilter =
    c.mediaFilter === 'with_image' ? ('with_image' as const) : null
  let excludedMediaFilter =
    c.excludedMediaFilter === 'with_image' ? ('with_image' as const) : null
  if (c.mediaFilter === 'without_image' && !excludedMediaFilter) {
    excludedMediaFilter = 'with_image'
  }
  if (c.excludedMediaFilter === 'without_image' && !mediaFilter) {
    mediaFilter = 'with_image'
  }

  return {
    includedTagNames: [...(c.includedTagNames ?? [])],
    excludedTagNames: [...(c.excludedTagNames ?? [])],
    untaggedOnly: Boolean(c.untaggedOnly),
    excludeUntagged: Boolean(c.excludeUntagged) && !c.untaggedOnly,
    pinnedOnly: Boolean(c.pinnedOnly),
    excludePinned: Boolean(c.excludePinned) && !c.pinnedOnly,
    chainedOnly: Boolean(c.chainedOnly),
    excludeChained: Boolean(c.excludeChained) && !c.chainedOnly,
    searchQuery: c.searchQuery ?? '',
    mediaFilter,
    excludedMediaFilter,
    selectedColors: [...(c.selectedColors ?? [])],
    excludedColors: [...(c.excludedColors ?? [])],
    includedDeckIds: [...(c.includedDeckIds ?? [])],
    excludedDeckIds: [...(c.excludedDeckIds ?? [])],
  }
}

/**
 * デッキの作成・名称変更・条件編集・他デッキ参照設定用モーダル。
 */
export function DeckModal(props: DeckModalProps) {
  const locale = () => props.locale ?? DEFAULT_LOCALE
  const nameInputId = createUniqueId()
  const queryInputId = createUniqueId()
  const initialName = untrack(() =>
    props.mode === 'edit' && props.deck ? props.deck.name : '',
  )
  const initialConditions = untrack(() =>
    props.mode === 'edit' && props.deck
      ? normalizeConditionsSnapshot(props.deck.conditions)
      : props.initialConditions
        ? normalizeConditionsSnapshot(props.initialConditions)
        : normalizeConditionsSnapshot(EMPTY_CONDITIONS),
  )

  const [name, setName] = createSignal(initialName)
  const [conditions, setConditions] =
    createSignal<DeckConditions>(initialConditions)
  const [isSubmitting, setIsSubmitting] = createSignal(false)
  const [isConfirmingDiscard, setIsConfirmingDiscard] = createSignal(false)
  const [isConfirmingDelete, setIsConfirmingDelete] = createSignal(false)

  const currentDeckId = () =>
    props.mode === 'edit' && props.deck ? props.deck.id : '__new_deck__'

  const circularRiskIds = createMemo(() =>
    props.mode === 'edit' && props.deck
      ? getCircularRiskDeckIds(props.deck.id, props.allDecks)
      : new Set<string>(),
  )

  const referencingDecks = createMemo(() =>
    props.mode === 'edit' && props.deck
      ? getReferencingDecks(props.allDecks, props.deck.id)
      : [],
  )

  const allTagNames = createMemo(() => {
    const cond = conditions()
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
    for (const tag of props.availableTags) pushName(tag.name)
    for (const n of cond.includedTagNames) pushName(n)
    for (const n of cond.excludedTagNames) pushName(n)
    return result.sort((a, b) => a.localeCompare(b, 'ja'))
  })

  const isDirty = createMemo(() => {
    if (name() !== initialName) return true
    return (
      JSON.stringify(normalizeConditionsSnapshot(conditions())) !==
      JSON.stringify(initialConditions)
    )
  })

  const canSubmit = () =>
    (props.mode === 'create' || isDirty()) &&
    !isSubmitting() &&
    name().trim().length > 0

  const attemptClose = () => {
    if (isSubmitting()) return
    if (!isDirty()) {
      props.onClose()
      return
    }
    setIsConfirmingDiscard(true)
  }

  useModalEscape({ onEscape: attemptClose })

  const toggleTagState = (tagName: string) => {
    const cond = conditions()
    const key = tagName.trim().toLowerCase()
    const isInc = cond.includedTagNames.some(
      (n) => n.trim().toLowerCase() === key,
    )
    const isExc = cond.excludedTagNames.some(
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
    const cond = conditions()
    if (!cond.untaggedOnly && !cond.excludeUntagged) {
      setConditions((prev) => ({
        ...prev,
        untaggedOnly: true,
        excludeUntagged: false,
      }))
    } else if (cond.untaggedOnly) {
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

  const toggleImageState = () => {
    const cond = conditions()
    const isInc = cond.mediaFilter === 'with_image'
    const isExc = cond.excludedMediaFilter === 'with_image'
    if (!isInc && !isExc) {
      setConditions((prev) => ({
        ...prev,
        mediaFilter: 'with_image',
        excludedMediaFilter: null,
      }))
    } else if (isInc) {
      setConditions((prev) => ({
        ...prev,
        mediaFilter: null,
        excludedMediaFilter: 'with_image',
      }))
    } else {
      setConditions((prev) => ({
        ...prev,
        mediaFilter: null,
        excludedMediaFilter: null,
      }))
    }
  }

  const togglePinnedState = () => {
    const cond = conditions()
    if (!cond.pinnedOnly && !cond.excludePinned) {
      setConditions((prev) => ({
        ...prev,
        pinnedOnly: true,
        excludePinned: false,
      }))
    } else if (cond.pinnedOnly) {
      setConditions((prev) => ({
        ...prev,
        pinnedOnly: false,
        excludePinned: true,
      }))
    } else {
      setConditions((prev) => ({
        ...prev,
        pinnedOnly: false,
        excludePinned: false,
      }))
    }
  }

  const toggleChainedState = () => {
    const cond = conditions()
    if (!cond.chainedOnly && !cond.excludeChained) {
      setConditions((prev) => ({
        ...prev,
        chainedOnly: true,
        excludeChained: false,
      }))
    } else if (cond.chainedOnly) {
      setConditions((prev) => ({
        ...prev,
        chainedOnly: false,
        excludeChained: true,
      }))
    } else {
      setConditions((prev) => ({
        ...prev,
        chainedOnly: false,
        excludeChained: false,
      }))
    }
  }

  const toggleColorState = (color: NoteColor) => {
    const cond = conditions()
    const incList = cond.selectedColors ?? []
    const excList = cond.excludedColors ?? []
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
    if (circularRiskIds().has(targetId)) return
    const cond = conditions()
    const incList = cond.includedDeckIds ?? []
    const excList = cond.excludedDeckIds ?? []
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

  const handleSubmit = async (e?: SubmitEvent) => {
    e?.preventDefault()
    if (!canSubmit()) return
    const trimmedName = name().trim()
    if (!trimmedName) {
      props.onShowToast(
        getLocalizedText(locale(), {
          en: 'Please enter a deck name',
          ja: 'Deck 名を入力してください',
        }),
        'error',
        { autoDismiss: false },
      )
      return
    }

    const cond = conditions()
    try {
      validateDeckLinks(
        currentDeckId(),
        cond.includedDeckIds ?? [],
        cond.excludedDeckIds ?? [],
        props.allDecks,
      )
    } catch (err) {
      props.onShowToast(
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Invalid deck reference',
          ja: 'Deck の参照設定が不正です',
        }),
        'error',
        { autoDismiss: false },
      )
      return
    }

    setIsSubmitting(true)
    try {
      const cleanedConditions: DeckConditions = {
        includedTagNames: cond.untaggedOnly ? [] : cond.includedTagNames,
        excludedTagNames: cond.excludedTagNames,
        untaggedOnly: cond.untaggedOnly,
        ...(cond.excludeUntagged && !cond.untaggedOnly
          ? { excludeUntagged: true }
          : {}),
        ...(cond.pinnedOnly ? { pinnedOnly: true } : {}),
        ...(cond.excludePinned && !cond.pinnedOnly
          ? { excludePinned: true }
          : {}),
        ...(cond.chainedOnly ? { chainedOnly: true } : {}),
        ...(cond.excludeChained && !cond.chainedOnly
          ? { excludeChained: true }
          : {}),
        searchQuery: cond.searchQuery,
        ...(cond.mediaFilter ? { mediaFilter: cond.mediaFilter } : {}),
        ...(cond.excludedMediaFilter
          ? { excludedMediaFilter: cond.excludedMediaFilter }
          : {}),
        ...(cond.selectedColors && cond.selectedColors.length > 0
          ? { selectedColors: cond.selectedColors }
          : {}),
        ...(cond.excludedColors && cond.excludedColors.length > 0
          ? { excludedColors: cond.excludedColors }
          : {}),
        ...(cond.includedDeckIds && cond.includedDeckIds.length > 0
          ? { includedDeckIds: cond.includedDeckIds }
          : {}),
        ...(cond.excludedDeckIds && cond.excludedDeckIds.length > 0
          ? { excludedDeckIds: cond.excludedDeckIds }
          : {}),
      }

      await props.onSubmit({
        ...(props.mode === 'edit' && props.deck ? { id: props.deck.id } : {}),
        name: trimmedName,
        conditions: cleanedConditions,
      })
      props.onClose()
    } catch (err) {
      props.onShowToast(
        resolveLocalizedErrorMessage(err, locale(), {
          en: 'Failed to save deck',
          ja: 'Deck の保存に失敗しました',
        }),
        'error',
        { autoDismiss: false },
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  useModalSubmitShortcut({
    enabled: () =>
      canSubmit() && !isConfirmingDiscard() && !isConfirmingDelete(),
    onSubmit: () => void handleSubmit(),
  })

  const handleConfirmDelete = async () => {
    if (
      props.mode !== 'edit' ||
      !props.deck ||
      !props.onDelete ||
      isSubmitting()
    ) {
      return
    }
    setIsSubmitting(true)
    try {
      await props.onDelete(props.deck.id)
      props.onClose()
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <ModalOverlay onClose={attemptClose}>
      <DialogShell
        ariaLabel={props.mode === 'create' ? 'Create deck' : 'Edit deck'}
        size="lg"
        surface="bg"
        scrollable
        class="max-h-[88dvh]"
      >
        <ModalHeader
          title={props.mode === 'create' ? 'Create deck' : 'Edit deck'}
          icon={<Layers class="h-4 w-4 text-th-accent" aria-hidden="true" />}
          actions={
            <>
              <Show when={props.mode === 'edit' && props.onDelete}>
                <IconButton
                  variant="danger"
                  disabled={isSubmitting()}
                  onClick={() => setIsConfirmingDelete(true)}
                  label="Delete deck"
                  icon={<Trash2 class="h-4.5 w-4.5" aria-hidden="true" />}
                />
              </Show>
              <IconButton
                variant="primary"
                disabled={!canSubmit()}
                active={canSubmit()}
                onClick={() => void handleSubmit()}
                label={props.mode === 'create' ? 'Create deck' : 'Save changes'}
                icon={<Check class="h-4.5 w-4.5" aria-hidden="true" />}
              />
            </>
          }
          onClose={attemptClose}
          closeDisabled={isSubmitting()}
          closeTitle="Discard and close"
        />

        <form
          onSubmit={(e) => void handleSubmit(e)}
          class="flex-1 space-y-4 overflow-y-auto p-5"
        >
          <div>
            <label
              for={nameInputId}
              class="mb-1 block text-xs font-medium text-th-text"
            >
              Deck name <span class="text-th-danger">*</span>
            </label>
            <FieldInput
              id={nameInputId}
              type="text"
              value={name()}
              onInput={(e) => setName(e.currentTarget.value)}
              placeholder="e.g. Unsorted TODO"
              autofocus
              disabled={isSubmitting()}
              class="px-3 md:text-sm"
            />
          </div>

          <div>
            <label
              for={queryInputId}
              class="mb-1 block text-xs font-medium text-th-text"
            >
              Search keywords
            </label>
            <FieldInput
              id={queryInputId}
              type="text"
              value={conditions().searchQuery}
              onInput={(e) =>
                setConditions((prev) => ({
                  ...prev,
                  searchQuery: e.currentTarget.value,
                }))
              }
              placeholder="Words in body (prefix - to exclude)"
              disabled={isSubmitting()}
              class="px-3 md:text-sm"
            />
          </div>

          <div class="space-y-4 border-t border-th-border pt-3">
            <p class="text-2xs text-th-text-muted">
              Click each condition to cycle: Include → Exclude → Clear
            </p>

            <div class="space-y-2.5">
              <span class="block text-xs font-medium text-th-text">
                Filters, decks, and tags
              </span>

              <div class="flex flex-wrap gap-1.5">
                <TriStateChip
                  mode={resolveTriStateMode(
                    Boolean(conditions().untaggedOnly),
                    Boolean(conditions().excludeUntagged),
                  )}
                  label="Untagged"
                  disabled={isSubmitting()}
                  onClick={toggleUntaggedState}
                >
                  <FolderX class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Untagged</span>
                </TriStateChip>

                <TriStateChip
                  mode={resolveTriStateMode(
                    Boolean(conditions().pinnedOnly),
                    Boolean(conditions().excludePinned),
                  )}
                  label="Pinned"
                  disabled={isSubmitting()}
                  onClick={togglePinnedState}
                >
                  <Pin class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Pinned</span>
                </TriStateChip>

                <TriStateChip
                  mode={resolveTriStateMode(
                    Boolean(conditions().chainedOnly),
                    Boolean(conditions().excludeChained),
                  )}
                  label="Chained"
                  disabled={isSubmitting()}
                  onClick={toggleChainedState}
                >
                  <Link2 class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Chained</span>
                </TriStateChip>

                <TriStateChip
                  mode={resolveTriStateMode(
                    conditions().mediaFilter === 'with_image',
                    conditions().excludedMediaFilter === 'with_image',
                  )}
                  label="Image"
                  disabled={isSubmitting()}
                  onClick={toggleImageState}
                >
                  <ImageIcon class="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>Image</span>
                </TriStateChip>
              </div>

              <div class="border-t border-th-border/70 pt-2.5">
                <div class="flex flex-wrap gap-1.5">
                  <For each={props.allDecks}>
                    {(candidate) => {
                      const isRisk = () => circularRiskIds().has(candidate.id)
                      const isInc = () =>
                        (conditions().includedDeckIds ?? []).includes(
                          candidate.id,
                        )
                      const isExc = () =>
                        (conditions().excludedDeckIds ?? []).includes(
                          candidate.id,
                        )
                      const disabledTitle = () =>
                        isRisk()
                          ? candidate.id === props.deck?.id
                            ? 'Cannot select the deck currently being edited'
                            : 'Cannot select because it would cause a circular reference'
                          : undefined
                      return (
                        <TriStateChip
                          mode={resolveTriStateMode(isInc(), isExc())}
                          label={`Deck "${candidate.name}"`}
                          disabled={isSubmitting() || isRisk()}
                          mutedDisabled={isRisk()}
                          title={disabledTitle()}
                          onClick={() => toggleDeckRefState(candidate.id)}
                        >
                          <Layers class="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{candidate.name}</span>
                        </TriStateChip>
                      )
                    }}
                  </For>

                  <For each={allTagNames()}>
                    {(tagName) => {
                      const key = tagName.trim().toLowerCase()
                      const isInc = () =>
                        !conditions().untaggedOnly &&
                        conditions().includedTagNames.some(
                          (n) => n.trim().toLowerCase() === key,
                        )
                      const isExc = () =>
                        conditions().excludedTagNames.some(
                          (n) => n.trim().toLowerCase() === key,
                        )
                      return (
                        <TriStateChip
                          mode={resolveTriStateMode(isInc(), isExc())}
                          label={tagName}
                          disabled={isSubmitting()}
                          onClick={() => toggleTagState(tagName)}
                        >
                          <Show when={isExc()}>
                            <Ban class="h-3 w-3" aria-hidden="true" />
                          </Show>
                          <span>{tagName}</span>
                        </TriStateChip>
                      )
                    }}
                  </For>
                </div>
              </div>
            </div>

            <div class="min-w-0">
              <span class="mb-1.5 block text-xs font-medium text-th-text">
                Color
              </span>
              <div class="flex flex-wrap gap-1.5">
                <For each={CARD_COLORS}>
                  {(colorOption) => {
                    const isInc = () =>
                      (conditions().selectedColors ?? []).includes(
                        colorOption.id,
                      )
                    const isExc = () =>
                      (conditions().excludedColors ?? []).includes(
                        colorOption.id,
                      )
                    return (
                      <TriStateChip
                        mode={resolveTriStateMode(isInc(), isExc())}
                        label={colorOption.label}
                        disabled={isSubmitting()}
                        onClick={() => toggleColorState(colorOption.id)}
                        class="text-2xs"
                      >
                        <span
                          class={`h-2.5 w-2.5 rounded-full border ${colorOption.swatchClass}`}
                          aria-hidden="true"
                        />
                        <span>{colorOption.label}</span>
                      </TriStateChip>
                    )
                  }}
                </For>
              </div>
            </div>
          </div>
        </form>
      </DialogShell>

      <Show when={isConfirmingDiscard()}>
        <ConfirmDialog
          title={getLocalizedText(locale(), {
            en: 'Discard changes?',
            ja: '変更を破棄しますか？',
          })}
          description={getLocalizedText(locale(), {
            en: 'Unsaved changes to this Deck will be discarded.',
            ja: '保存されていない Deck の変更内容は失われます。',
          })}
          confirmLabel="Discard"
          onConfirm={() => props.onClose()}
          onCancel={() => setIsConfirmingDiscard(false)}
        />
      </Show>

      <Show when={isConfirmingDelete() && props.deck}>
        {(d) => (
          <ConfirmDialog
            title={getLocalizedText(locale(), {
              en: `Delete Deck "${d().name}"?`,
              ja: `Deck「${d().name}」を削除しますか？`,
            })}
            description={
              referencingDecks().length > 0
                ? getLocalizedText(locale(), {
                    en: `This Deck is referenced by other Decks, so it will also be automatically removed from their conditions (${referencingDecks()
                      .map((item) => item.name)
                      .join(' / ')}).`,
                    ja: `この Deck は以下の他 Deck から参照されているため、条件からも自動的に除去されます（${referencingDecks()
                      .map((item) => item.name)
                      .join(' / ')}）。`,
                  })
                : getLocalizedText(locale(), {
                    en: 'Only the saved search filter will be deleted (Cards themselves will not be deleted).',
                    ja: '保存済みの検索条件のみ削除されます（Card 本体は削除されません）。',
                  })
            }
            isSubmitting={isSubmitting()}
            onConfirm={() => void handleConfirmDelete()}
            onCancel={() => setIsConfirmingDelete(false)}
          />
        )}
      </Show>
    </ModalOverlay>
  )
}
