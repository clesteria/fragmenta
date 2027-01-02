import {
  buildFontFamilyValue,
  DISPLAY_FONT_CSS_VARS,
  DISPLAY_FONT_FALLBACK_VARS,
  type DisplayFontSlot,
} from '../../domain/displayFonts'

export const SYSTEM_DEFAULT_FONT_LABEL = 'System default'

export interface FontPickerCandidate {
  /** `null` は System default（既定値）を表す */
  value: string | null
  label: string
}

/**
 * 仮プレビュー用の CSS カスタムプロパティ（`--app-font-preview`）の値を解決する。
 * - 文字列: カスタムフォント候補をハイライト中
 * - `null`: `System default` をハイライト中
 * - `undefined`: ハイライトなし（0 件時など）→ 選択中区分の現在設定値を参照
 */
export function resolveFontPreviewValue(
  slot: DisplayFontSlot,
  highlightedValue: string | null | undefined,
): string {
  if (highlightedValue === undefined) {
    return `var(${DISPLAY_FONT_CSS_VARS[slot]})`
  }
  if (highlightedValue === null) {
    return DISPLAY_FONT_FALLBACK_VARS[slot]
  }
  return (
    buildFontFamilyValue(slot, highlightedValue) ??
    DISPLAY_FONT_FALLBACK_VARS[slot]
  )
}

/**
 * OS フォント一覧と検索クエリからピッカー候補リストを構築する。
 * 検索語が空のときは先頭に `System default` を配置し、
 * 検索入力中は `"System default"` も含めて大文字・小文字を区別しない部分一致で絞り込む。
 */
export function buildFontPickerCandidates(
  families: readonly string[],
  query: string,
): FontPickerCandidate[] {
  const allCandidates: FontPickerCandidate[] = [
    { value: null, label: SYSTEM_DEFAULT_FONT_LABEL },
    ...families.map((family) => ({ value: family, label: family })),
  ]
  const normalizedQuery = query.trim().toLowerCase()
  if (normalizedQuery === '') {
    return allCandidates
  }
  return allCandidates.filter((candidate) =>
    candidate.label.toLowerCase().includes(normalizedQuery),
  )
}

/**
 * 候補リスト内で現在の設定値に一致するインデックスを返す（見つからない場合は 0、空なら -1）。
 */
export function getInitialFontPickerIndex(
  candidates: readonly FontPickerCandidate[],
  selectedValue: string | null,
): number {
  if (candidates.length === 0) return -1
  const selectedIdx = candidates.findIndex(
    (candidate) => candidate.value === selectedValue,
  )
  return selectedIdx >= 0 ? selectedIdx : 0
}

/**
 * 上下キーによる次のハイライトインデックスを算出する（先頭・末尾はループ）。
 * 候補が 0 件の場合または対象外キーの場合は `null` を返す。
 */
export function getNextFontPickerIndex(
  currentIndex: number,
  candidateCount: number,
  key: string,
): number | null {
  if (candidateCount <= 0) return null
  if (key === 'ArrowDown') {
    if (currentIndex < 0 || currentIndex >= candidateCount - 1) return 0
    return currentIndex + 1
  }
  if (key === 'ArrowUp') {
    if (currentIndex <= 0 || currentIndex >= candidateCount) {
      return candidateCount - 1
    }
    return currentIndex - 1
  }
  return null
}

/**
 * IME 変換中のキーイベント（`isComposing` または `keyCode === 229`）かどうかを判定する。
 */
export function isImeComposingKeyEvent(
  event: Partial<Pick<KeyboardEvent, 'isComposing' | 'keyCode'>>,
): boolean {
  return event.isComposing === true || event.keyCode === 229
}
