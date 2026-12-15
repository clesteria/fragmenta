import { describe, expect, it } from 'vitest'
import { resolveConfirmDialogTabTarget } from './confirmDialogFocusUtils'

describe('resolveConfirmDialogTabTarget', () => {
  it('Cancel と Confirm の間で Tab / Shift+Tab フォーカスを循環させる', () => {
    const cancelBtn = { id: 'cancel', disabled: false }
    const confirmBtn = { id: 'confirm', disabled: false }
    const buttons = [cancelBtn, confirmBtn]

    // Cancel -> Tab -> Confirm -> Tab -> Cancel
    expect(resolveConfirmDialogTabTarget(buttons, cancelBtn, false)).toBe(
      confirmBtn,
    )
    expect(resolveConfirmDialogTabTarget(buttons, confirmBtn, false)).toBe(
      cancelBtn,
    )

    // Cancel -> Shift+Tab -> Confirm -> Shift+Tab -> Cancel
    expect(resolveConfirmDialogTabTarget(buttons, cancelBtn, true)).toBe(
      confirmBtn,
    )
    expect(resolveConfirmDialogTabTarget(buttons, confirmBtn, true)).toBe(
      cancelBtn,
    )
  })

  it('ダイアログ外にフォーカスがある場合は Tab で Cancel、Shift+Tab で Confirm を返す', () => {
    const cancelBtn = { id: 'cancel', disabled: false }
    const confirmBtn = { id: 'confirm', disabled: false }
    const outsideEl = { id: 'outside' }

    expect(
      resolveConfirmDialogTabTarget([cancelBtn, confirmBtn], outsideEl, false),
    ).toBe(cancelBtn)
    expect(
      resolveConfirmDialogTabTarget([cancelBtn, confirmBtn], outsideEl, true),
    ).toBe(confirmBtn)
  })

  it('disabled なボタンをスキップし、有効ボタンがなければ null を返す', () => {
    const cancelBtn = { id: 'cancel', disabled: true }
    const confirmBtn = { id: 'confirm', disabled: true }

    expect(
      resolveConfirmDialogTabTarget([cancelBtn, confirmBtn], null, false),
    ).toBeNull()
  })
})
