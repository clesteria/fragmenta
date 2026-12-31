import { describe, expect, it } from 'vitest'
import {
  ZOOM_DEFAULT,
  ZOOM_MAX,
  ZOOM_MIN,
  clampZoomFactor,
  parseStoredZoomFactor,
  resolveZoomShortcutAction,
  stepZoomFactor,
  type ZoomKeyEventLike,
} from './zoom'

function makeKeyEvent(
  overrides: Partial<ZoomKeyEventLike> = {},
): ZoomKeyEventLike {
  return {
    key: '',
    code: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    isComposing: false,
    ...overrides,
  }
}

describe('clampZoomFactor', () => {
  it('範囲内の値を 0.1 刻みに丸める', () => {
    expect(clampZoomFactor(1.0)).toBe(1.0)
    expect(clampZoomFactor(1.23)).toBe(1.2)
    expect(clampZoomFactor(1.25)).toBe(1.3)
    expect(clampZoomFactor(0.1 + 0.2 + 0.7)).toBe(1.0)
  })

  it('上限・下限でクランプし、非有限数は初期値を返す', () => {
    expect(clampZoomFactor(0.2)).toBe(ZOOM_MIN)
    expect(clampZoomFactor(-1)).toBe(ZOOM_MIN)
    expect(clampZoomFactor(3.0)).toBe(ZOOM_MAX)
    expect(clampZoomFactor(Number.NaN)).toBe(ZOOM_DEFAULT)
    expect(clampZoomFactor(Number.POSITIVE_INFINITY)).toBe(ZOOM_DEFAULT)
    expect(clampZoomFactor(Number.NEGATIVE_INFINITY)).toBe(ZOOM_DEFAULT)
  })
})

describe('stepZoomFactor', () => {
  it('0.1 刻みで拡大・縮小し、境界でクランプする', () => {
    expect(stepZoomFactor(1.0, 'in')).toBe(1.1)
    expect(stepZoomFactor(1.1, 'in')).toBe(1.2)
    expect(stepZoomFactor(1.2, 'out')).toBe(1.1)
    expect(stepZoomFactor(ZOOM_MAX, 'in')).toBe(ZOOM_MAX)
    expect(stepZoomFactor(ZOOM_MIN, 'out')).toBe(ZOOM_MIN)
  })
})

describe('parseStoredZoomFactor', () => {
  it('未設定・空文字・空白のみ・非有限数・不正文字列は初期値を返す', () => {
    expect(parseStoredZoomFactor(undefined)).toBe(ZOOM_DEFAULT)
    expect(parseStoredZoomFactor(null)).toBe(ZOOM_DEFAULT)
    expect(parseStoredZoomFactor('')).toBe(ZOOM_DEFAULT)
    expect(parseStoredZoomFactor('   ')).toBe(ZOOM_DEFAULT)
    expect(parseStoredZoomFactor('NaN')).toBe(ZOOM_DEFAULT)
    expect(parseStoredZoomFactor('Infinity')).toBe(ZOOM_DEFAULT)
    expect(parseStoredZoomFactor('-Infinity')).toBe(ZOOM_DEFAULT)
    expect(parseStoredZoomFactor('abc')).toBe(ZOOM_DEFAULT)
  })

  it('有限な範囲外・刻み外の値を丸めてクランプする', () => {
    expect(parseStoredZoomFactor('0.2')).toBe(ZOOM_MIN)
    expect(parseStoredZoomFactor('1.23')).toBe(1.2)
    expect(parseStoredZoomFactor('3.0')).toBe(ZOOM_MAX)
    expect(parseStoredZoomFactor(' 1.5 ')).toBe(1.5)
  })
})

describe('resolveZoomShortcutAction', () => {
  it('テンキーと + 入力を Cmd/Ctrl 併用時のみ判定する', () => {
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({ metaKey: true, code: 'NumpadAdd', key: '+' }),
      ),
    ).toBe('zoom-in')
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({
          ctrlKey: true,
          shiftKey: true,
          code: 'Semicolon',
          key: '+',
        }),
      ),
    ).toBe('zoom-in')
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({
          metaKey: true,
          shiftKey: true,
          code: 'Equal',
          key: '+',
        }),
      ),
    ).toBe('zoom-in')
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({ metaKey: true, code: 'NumpadSubtract', key: '-' }),
      ),
    ).toBe('zoom-out')
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({ ctrlKey: true, code: 'Numpad0', key: '0' }),
      ),
    ).toBe('zoom-reset')
  })

  it('OS メニュー accelerator 担当キー（=/ - / 0）は二重発火回避のため無視する', () => {
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({ metaKey: true, code: 'Equal', key: '=' }),
      ),
    ).toBeNull()
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({ metaKey: true, code: 'Minus', key: '-' }),
      ),
    ).toBeNull()
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({ metaKey: true, code: 'Digit0', key: '0' }),
      ),
    ).toBeNull()
  })

  it('修飾キーなし・altKey 併用・IME 変換中は無視する', () => {
    expect(
      resolveZoomShortcutAction(makeKeyEvent({ code: 'NumpadAdd', key: '+' })),
    ).toBeNull()
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({
          metaKey: true,
          altKey: true,
          code: 'NumpadAdd',
          key: '+',
        }),
      ),
    ).toBeNull()
    expect(
      resolveZoomShortcutAction(
        makeKeyEvent({
          ctrlKey: true,
          isComposing: true,
          code: 'NumpadSubtract',
          key: '-',
        }),
      ),
    ).toBeNull()
  })
})
