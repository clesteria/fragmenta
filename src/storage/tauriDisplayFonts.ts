import {
  buildFontFamilyValue,
  DISPLAY_FONT_CSS_VARS,
  DISPLAY_FONT_SLOTS,
  normalizeDisplayFontSettings,
  parseDisplayFontSettings,
  serializeDisplayFontSettings,
  type DisplayFontSettings,
} from '../domain/displayFonts'
import { kvStore } from './kvStore'
import { invokeTauri } from './runtime'

/** Tauri 版の表示フォント設定を端末ローカル（`state.json` の `extraKeys`）へ保存するキー */
export const DISPLAY_FONTS_STORAGE_KEY = 'fragmenta_display_fonts_v1'

/**
 * `kvStore` から表示フォント設定を読み込む。
 * 未設定・破損 JSON の場合は安全に既定値（全区分 `null`）を返す。
 */
export function loadDisplayFontSettings(): DisplayFontSettings {
  return parseDisplayFontSettings(kvStore.getItem(DISPLAY_FONTS_STORAGE_KEY))
}

/**
 * 表示フォント設定を正規化して `kvStore` へ保存する。
 * 全区分が未設定の場合はキーを削除して `state.json` を肥大化させない。
 */
export function saveDisplayFontSettings(
  settings: DisplayFontSettings,
): DisplayFontSettings {
  const normalized = normalizeDisplayFontSettings(settings)
  const hasCustomFont = DISPLAY_FONT_SLOTS.some(
    (slot) => normalized[slot] !== null,
  )
  if (hasCustomFont) {
    kvStore.setItem(
      DISPLAY_FONTS_STORAGE_KEY,
      serializeDisplayFontSettings(normalized),
    )
  } else {
    kvStore.removeItem(DISPLAY_FONTS_STORAGE_KEY)
  }
  return normalized
}

/**
 * 表示フォント設定をルート要素の CSS カスタムプロパティへ即時適用する。
 * 未設定の区分は `removeProperty` で CSS の既定値（継承関係含む）へ戻す。
 */
export function applyDisplayFontSettings(
  settings: DisplayFontSettings,
  target?: HTMLElement,
): void {
  const root =
    target ??
    (typeof document !== 'undefined' ? document.documentElement : undefined)
  if (!root) return

  for (const slot of DISPLAY_FONT_SLOTS) {
    const cssVar = DISPLAY_FONT_CSS_VARS[slot]
    const value = buildFontFamilyValue(slot, settings[slot])
    if (value === null) {
      root.style.removeProperty(cssVar)
    } else {
      root.style.setProperty(cssVar, value)
    }
  }
}

/**
 * 保存済み表示フォント設定を読み込んで即時適用する（起動時 FOUC 対策用）。
 */
export function applyStoredDisplayFontSettings(): void {
  applyDisplayFontSettings(loadDisplayFontSettings())
}

/**
 * OS にインストール済みのフォントファミリー名一覧を Tauri コマンド経由で取得する。
 */
export function listSystemFontFamilies(): Promise<string[]> {
  return invokeTauri<string[]>('fonts_list_families')
}
