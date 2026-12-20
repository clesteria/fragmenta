import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('連結（Chain）とフォーカスビュー', () => {
  test('ノート同士の連結・フォーカスビューでの上流/下流移動・連結解除ができる', async ({
    page,
  }) => {
    await gotoApp(page)

    const parentText = 'E2E連結テスト親ノート'
    const childText = 'E2E連結テスト子ノート'

    // 1. 親ノートと子ノートを作成
    await createNote(page, { content: parentText })
    await createNote(page, { content: childText })

    // 2. 親ノートをフォーカスビュー経由で編集して子ノートを検索・連結
    await noteCardByText(page, parentText).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Edit card' })
      .click()

    const editDialog = page.getByRole('dialog', { name: 'Edit card' })
    await expect(editDialog).toBeVisible()
    const linkInput = editDialog.getByPlaceholder(
      'Search existing cards to link...',
    )
    await linkInput.click()
    await linkInput.fill(childText)
    await editDialog.getByRole('button', { name: childText }).click()
    await expect(editDialog.getByLabel('Unlink chain')).toHaveCount(1)
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()

    // 3. 編集保存後は自動で親ノートのフォーカスビューへ復帰する
    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()
    await expect(focusDialog).toContainText(parentText)
    await expect(focusDialog).toContainText(childText)

    // 4. 下流（子ノート）ボタンをクリックして下流へ移動
    await focusDialog.getByRole('button', { name: childText }).click()

    // 移動後、上流に親ノートボタンが表示されていること → クリックして上流へ戻れること
    const parentLinkBtn = focusDialog.getByRole('button', { name: parentText })
    await expect(parentLinkBtn).toBeVisible()
    await parentLinkBtn.click()
    await expect(
      focusDialog.getByRole('button', { name: childText }),
    ).toBeVisible()

    // 5. フォーカスビューを閉じて、親ノートから連結を解除
    await page.keyboard.press('Escape')
    await expect(focusDialog).toBeHidden()

    await noteCardByText(page, parentText).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Edit card' })
      .click()
    const unlinkDialog = page.getByRole('dialog', { name: 'Edit card' })
    await expect(unlinkDialog).toBeVisible()
    await unlinkDialog.getByRole('button', { name: 'Unlink chain' }).click()
    await expect(unlinkDialog.getByLabel('Unlink chain')).toHaveCount(0)
    await unlinkDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(unlinkDialog).toBeHidden()

    // 連結解除の保存後も自動で親ノートのフォーカスビューへ復帰する
    await expect(focusDialog).toBeVisible()
    await expect(focusDialog).toContainText(parentText)
    await expect(focusDialog).not.toContainText(childText)

    // リロード後も連結解除が保持されていること（フォーカスビューを開いても子ノートが出ない）
    await page.reload()
    await noteCardByText(page, parentText).click()
    const verifyDialog = page.getByRole('dialog')
    await expect(verifyDialog).toBeVisible()
    await expect(verifyDialog).not.toContainText(childText)
  })

  test('PC 3カラム表示・左右キーボード移動・狭幅1列フォールバックが機能する', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await gotoApp(page)

    const parentText = 'E2E3カラム親ノート'
    const childText = 'E2E3カラム子ノート'

    await createNote(page, { content: parentText })
    await createNote(page, { content: childText })

    await noteCardByText(page, parentText).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Edit card' })
      .click()

    const editDialog = page.getByRole('dialog', { name: 'Edit card' })
    await expect(editDialog).toBeVisible()
    const linkInput = editDialog.getByPlaceholder(
      'Search existing cards to link...',
    )
    await linkInput.click()
    await linkInput.fill(childText)
    await editDialog.getByRole('button', { name: childText }).click()
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()

    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()
    await expect(focusDialog).toContainText(parentText)
    await expect(
      focusDialog.locator('[data-focus-layout="three-column"]'),
    ).toBeVisible()
    // prev が 0 件のため左カラムは詰められ、右カラムのみ表示される
    await expect(focusDialog.locator('[data-focus-column="prev"]')).toHaveCount(
      0,
    )
    await expect(
      focusDialog.locator('[data-focus-column="next"]'),
    ).toBeVisible()

    // ArrowRight で下流カードへカーソル移動し、SVG ワイヤーが表示されること
    await page.keyboard.press('ArrowRight')
    await expect(
      focusDialog.locator('[data-focus-wire="active"]'),
    ).toBeVisible()

    // ArrowLeft で中央カードへカーソルを戻したとき、カーソル枠線がクリップされずスクロールバーが出ないこと
    await page.keyboard.press('ArrowLeft')
    const centerOverflow = await focusDialog
      .locator('[data-focus-scroll="center"]')
      .evaluate((el) => ({
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      }))
    expect(centerOverflow.scrollWidth).toBeLessThanOrEqual(
      centerOverflow.clientWidth,
    )
    expect(centerOverflow.scrollHeight).toBeLessThanOrEqual(
      centerOverflow.clientHeight,
    )

    // 再度 ArrowRight で下流カードへカーソルを合わせて Enter で遷移し、左カラム（prev）に親カードが現れること
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('Enter')
    await expect(
      focusDialog.locator('[data-focus-column="prev"]'),
    ).toBeVisible()
    await expect(focusDialog.locator('[data-focus-column="next"]')).toHaveCount(
      0,
    )

    // 狭幅（lg 未満）へリサイズすると縦1列レイアウトへフォールバックすること
    await page.setViewportSize({ width: 800, height: 800 })
    await expect(
      focusDialog.locator('[data-focus-layout="single"]'),
    ).toBeVisible()
    await expect(
      focusDialog.locator('[data-focus-layout="three-column"]'),
    ).toHaveCount(0)
  })

  test('フォーカスビューから開いた編集・連結作成モーダルの復帰と元カード削除時のフォールバックが機能する', async ({
    page,
  }) => {
    await gotoApp(page)

    const parentText = 'E2E復帰テスト親ノート'
    const childText = 'E2E復帰テスト子ノート'
    const linkedNewText = 'E2E復帰テスト連結新規ノート'

    // 1. 親ノートと子ノートを作成し、フォーカス経由の編集で連結
    await createNote(page, { content: parentText })
    await createNote(page, { content: childText })

    await noteCardByText(page, parentText).click()
    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()

    // 2. 編集モーダルを開いて Esc で閉じると元のフォーカスビューへ復帰する
    await focusDialog.getByRole('button', { name: 'Edit card' }).click()
    const editDialog = page.getByRole('dialog', { name: 'Edit card' })
    await expect(editDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(editDialog).toBeHidden()
    await expect(focusDialog).toBeVisible()
    await expect(focusDialog).toContainText(parentText)

    // 3. 連結カード作成モーダルから作成すると元のフォーカスビューへ復帰する
    await focusDialog
      .getByRole('button', { name: 'Create chained card' })
      .click()
    const createDialog = page.getByRole('dialog', { name: 'New card' })
    await expect(createDialog).toBeVisible()
    await createDialog
      .getByPlaceholder(
        'Enter body in Markdown (max 256 visible characters)...',
      )
      .fill(linkedNewText)
    await createDialog.getByRole('button', { name: 'Create card' }).click()
    await expect(createDialog).toBeHidden()
    await expect(focusDialog).toBeVisible()
    await expect(focusDialog).toContainText(parentText)
    await expect(focusDialog).toContainText(linkedNewText)

    // 4. 編集モーダルで子ノートを連結後、別カード（子ノート）編集へ切り替えて閉じても元の親フォーカスへ復帰する
    await focusDialog.getByRole('button', { name: 'Edit card' }).click()
    await expect(editDialog).toBeVisible()
    const linkInput = editDialog.getByPlaceholder(
      'Search existing cards to link...',
    )
    await linkInput.click()
    await linkInput.fill(childText)
    await editDialog.getByRole('button', { name: childText }).click()
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()
    await expect(focusDialog).toBeVisible()

    await focusDialog.getByRole('button', { name: 'Edit card' }).click()
    await expect(editDialog).toBeVisible()
    await editDialog.getByRole('button', { name: childText }).click()
    await expect(
      editDialog.getByPlaceholder(
        'Enter body in Markdown (max 256 visible characters)...',
      ),
    ).toHaveValue(childText)
    await page.keyboard.press('Escape')
    await expect(editDialog).toBeHidden()
    await expect(focusDialog).toBeVisible()
    await expect(focusDialog).toContainText(parentText)

    // 5. 元カード（親ノート）を編集モーダル内で削除するとメイングリッドへ戻る
    await focusDialog.getByRole('button', { name: 'Edit card' }).click()
    await expect(editDialog).toBeVisible()
    await editDialog.getByRole('button', { name: 'Delete card' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(noteCardByText(page, parentText)).toHaveCount(0)
  })
})
