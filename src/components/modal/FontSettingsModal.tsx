import {
  createEffect,
  createMemo,
  createSignal,
  createUniqueId,
  For,
  onSettled,
} from 'solid-js'
import {
  DISPLAY_FONT_SLOTS,
  type DisplayFontSettings,
  type DisplayFontSlot,
} from '../../domain/displayFonts'
import { getLocalizedText, type Locale } from '../../domain/i18n'
import { useModalEscape } from '../../hooks'
import {
  applyDisplayFontSettings,
  listSystemFontFamilies,
  loadDisplayFontSettings,
  saveDisplayFontSettings,
} from '../../storage/tauriDisplayFonts'
import { DialogShell } from '../ui/DialogShell'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'
import { FontPicker } from './FontPicker'
import { isStaleFontRequest, resolveFontPreviewValue } from './fontPickerUtils'

const PREVIEW_CSS_VAR = '--app-font-preview'

interface FontSlotMeta {
  slot: DisplayFontSlot
  label: string
  previewLine1: string
  previewLine2: string
}

const FONT_SLOT_METAS: readonly FontSlotMeta[] = [
  {
    slot: 'ui',
    label: 'UI font',
    previewLine1: 'Fragmenta UI — AaBbCc 0123',
    previewLine2: '日本語 UI ラベル・ボタン表示サンプル',
  },
  {
    slot: 'body',
    label: 'Card body font',
    previewLine1: 'The quick brown fox jumps over the lazy dog. 0123',
    previewLine2: '日本語のカード本文プレビュー文字列サンプル',
  },
  {
    slot: 'mono',
    label: 'Monospace font',
    previewLine1: 'const card = { id: 123, ok: true };',
    previewLine2: '// 等幅コード・数値の桁揃え確認 0O1lI',
  },
]

const FONT_SLOT_META_MAP: Readonly<Record<DisplayFontSlot, FontSlotMeta>> = {
  ui: FONT_SLOT_METAS[0],
  body: FONT_SLOT_METAS[1],
  mono: FONT_SLOT_METAS[2],
}

export interface FontSettingsModalProps {
  locale: Locale
  onClose: () => void
}

/**
 * Tauri デスクトップ版専用の表示フォント設定モーダル（1 画面完結）。
 * 種別タブ・仮プレビュー・固定高さの検索付きフォントリストで構成される。
 * `src/App.tsx` の `import.meta.env.VITE_TAURI === 'true'` 分岐配下でのみ
 * `lazy()` 読み込み・マウントされ、Web ビルドには含まれない。
 */
export function FontSettingsModal(props: FontSettingsModalProps) {
  const tabsBaseId = createUniqueId()
  const panelId = `${tabsBaseId}-panel`
  const tabId = (slot: DisplayFontSlot) => `${tabsBaseId}-tab-${slot}`

  const initialSettings = loadDisplayFontSettings()
  const [settings, setSettings] =
    createSignal<DisplayFontSettings>(initialSettings)
  const [families, setFamilies] = createSignal<string[]>([])
  const [isLoadingFonts, setIsLoadingFonts] = createSignal(true)
  const [fontsError, setFontsError] = createSignal<string | null>(null)
  const [activeSlot, setActiveSlot] = createSignal<DisplayFontSlot>('ui')
  const [highlightedValue, setHighlightedValue] = createSignal<
    string | null | undefined
  >(initialSettings.ui)

  const tabRefs: Partial<Record<DisplayFontSlot, HTMLButtonElement>> = {}
  let latestRequestId = 0

  const activeMeta = createMemo(() => FONT_SLOT_META_MAP[activeSlot()])

  useModalEscape({
    onEscape: () => props.onClose(),
  })

  // モーダルを開くたびに OS フォント一覧を IPC 再取得する（セッション内キャッシュなし）
  onSettled(() => {
    const requestId = ++latestRequestId
    let cancelled = false
    setIsLoadingFonts(true)
    setFontsError(null)

    void listSystemFontFamilies()
      .then((list) => {
        if (isStaleFontRequest(cancelled, requestId, latestRequestId)) return
        setFamilies(list)
      })
      .catch(() => {
        if (isStaleFontRequest(cancelled, requestId, latestRequestId)) return
        setFontsError(
          getLocalizedText(props.locale, {
            en: 'Failed to load system fonts. You can still reset to System default.',
            ja: 'システムフォント一覧の取得に失敗しました。System default へのリセットは可能です。',
          }),
        )
      })
      .finally(() => {
        if (isStaleFontRequest(cancelled, requestId, latestRequestId)) return
        setIsLoadingFonts(false)
      })

    return () => {
      cancelled = true
      document.documentElement.style.removeProperty(PREVIEW_CSS_VAR)
    }
  })

  // 仮プレビュー用 CSS 変数のみを更新し、アプリ本体の CSS 変数や保存状態は変更しない
  createEffect(
    () => resolveFontPreviewValue(activeSlot(), highlightedValue()),
    (previewValue) => {
      document.documentElement.style.setProperty(PREVIEW_CSS_VAR, previewValue)
    },
  )

  const handleSelectFont = (value: string | null) => {
    const slot = activeSlot()
    const next: DisplayFontSettings = {
      ...settings(),
      [slot]: value,
    }
    const normalized = saveDisplayFontSettings(next)
    applyDisplayFontSettings(normalized)
    setSettings(normalized)
  }

  const handleTabKeyDown = (e: KeyboardEvent, currentIndex: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    e.preventDefault()
    const count = DISPLAY_FONT_SLOTS.length
    const nextIndex =
      e.key === 'ArrowRight'
        ? (currentIndex + 1) % count
        : (currentIndex - 1 + count) % count
    const nextSlot = DISPLAY_FONT_SLOTS[nextIndex]
    setActiveSlot(nextSlot)
    tabRefs[nextSlot]?.focus()
  }

  return (
    <ModalOverlay onClose={() => props.onClose()}>
      <DialogShell ariaLabel="Font settings" size="lg" scrollable>
        <ModalHeader title="Font settings" onClose={() => props.onClose()} />

        <div class="flex min-h-0 flex-1 flex-col gap-3 px-5 py-4">
          <div
            role="tablist"
            aria-label="Font type"
            class="flex shrink-0 gap-1 rounded-lg border border-th-border bg-th-bg p-1"
          >
            <For each={DISPLAY_FONT_SLOTS}>
              {(slot, index) => {
                const meta = FONT_SLOT_META_MAP[slot]
                const isSelected = () => activeSlot() === slot
                return (
                  <button
                    ref={(el) => {
                      tabRefs[slot] = el
                    }}
                    id={tabId(slot)}
                    type="button"
                    role="tab"
                    aria-selected={isSelected() ? 'true' : 'false'}
                    aria-controls={panelId}
                    tabindex={isSelected() ? 0 : -1}
                    onClick={() => setActiveSlot(slot)}
                    onKeyDown={(e) => handleTabKeyDown(e, index())}
                    class={[
                      'min-w-0 flex-1 truncate rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-th-accent',
                      isSelected()
                        ? 'bg-th-surface text-th-text shadow-xs'
                        : 'text-th-text-muted hover:text-th-text',
                    ]}
                  >
                    {meta.label}
                  </button>
                )
              }}
            </For>
          </div>

          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId(activeSlot())}
            class="flex min-h-0 flex-1 flex-col gap-3"
          >
            {/* プレビュー枠はサンプル文字列のみを 2 行固定で表示し、はみ出しは省略する */}
            <div class="font-preview shrink-0 rounded-lg border border-th-border bg-th-bg px-3 py-2 text-xs leading-relaxed text-th-text">
              <div class="truncate">{activeMeta().previewLine1}</div>
              <div class="truncate">{activeMeta().previewLine2}</div>
            </div>

            <FontPicker
              slot={activeSlot()}
              slotLabel={activeMeta().label}
              families={families()}
              selectedValue={settings()[activeSlot()]}
              isLoading={isLoadingFonts()}
              loadError={fontsError()}
              onSelect={handleSelectFont}
              onHighlightChange={setHighlightedValue}
            />
          </div>
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
