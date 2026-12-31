/** ズーム倍率の最小値（50%） */
export const ZOOM_MIN = 0.5
/** ズーム倍率の最大値（200%） */
export const ZOOM_MAX = 2.0
/** ズーム倍率の変更刻み（10%） */
export const ZOOM_STEP = 0.1
/** ズーム倍率の初期値（100%） */
export const ZOOM_DEFAULT = 1.0

export type ZoomAction = 'zoom-in' | 'zoom-out' | 'zoom-reset'

export interface ZoomKeyEventLike {
  key: string
  code: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
  isComposing?: boolean
}

/**
 * ズーム倍率を 0.1 刻みに丸め、`[0.5, 2.0]` の範囲にクランプする。
 * 非有限数の場合は初期値 `1.0` を返す。
 */
export function clampZoomFactor(value: number): number {
  if (!Number.isFinite(value)) return ZOOM_DEFAULT
  const rounded = Math.round(value * 10) / 10
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, rounded))
}

/**
 * 現在のズーム倍率から拡大（`in`）または縮小（`out`）後の倍率を算出する。
 */
export function stepZoomFactor(
  current: number,
  direction: 'in' | 'out',
): number {
  const base = clampZoomFactor(current)
  const delta = direction === 'in' ? ZOOM_STEP : -ZOOM_STEP
  return clampZoomFactor(base + delta)
}

/**
 * 永続化された文字列からズーム倍率を復元する。
 * 未設定・空文字・空白のみ・非有限数・不正文字列の場合は初期値 `1.0` を返す。
 * 有限な範囲外・刻み外の値は 0.1 刻みへ丸めて `[0.5, 2.0]` へクランプする。
 */
export function parseStoredZoomFactor(raw: string | null | undefined): number {
  if (raw == null) return ZOOM_DEFAULT
  const trimmed = raw.trim()
  if (trimmed === '') return ZOOM_DEFAULT
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed)) return ZOOM_DEFAULT
  return clampZoomFactor(parsed)
}

/**
 * WebView 側 `keydown` で補完するズームショートカットのアクションを判定する。
 * OS メニュー accelerator（`CmdOrCtrl+=` / `CmdOrCtrl+-` / `CmdOrCtrl+0`）との
 * 二重発火を避けるため、テンキーと `+` 文字入力（JIS `Shift + ;` / US `Shift + =`）のみを対象とする。
 */
export function resolveZoomShortcutAction(
  event: ZoomKeyEventLike,
): ZoomAction | null {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return null
  if (event.isComposing) return null

  if (event.code === 'NumpadAdd' || event.key === '+') {
    return 'zoom-in'
  }
  if (event.code === 'NumpadSubtract') {
    return 'zoom-out'
  }
  if (event.code === 'Numpad0') {
    return 'zoom-reset'
  }
  return null
}
