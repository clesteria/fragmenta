import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('モバイルビューポート操作', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('ドロワー開閉・絞り込み・付箋作成とモーダル操作がモバイル幅で動作する', async ({
    page,
  }) => {
    await gotoApp(page)

    // 1. モバイル用メニューボタンでサイドバードロワーを開く
    await page.getByRole('button', { name: 'Open menu' }).click()
    const closeDrawerBtn = page.getByRole('button', {
      name: 'Close menu',
    })
    await expect(closeDrawerBtn).toBeVisible()

    // タグをクリックして絞り込み（選択後もドロワーは開いたままのため手動で閉じて結果を確認）
    await page
      .getByRole('button', { name: /基本概念/ })
      .first()
      .click()
    await expect(closeDrawerBtn).toBeVisible()
    await closeDrawerBtn.click()
    await expect(closeDrawerBtn).toBeHidden()
    await page.getByRole('button', { name: 'Open keyword search' }).click()
    await expect(page.getByLabel('Active filters')).toContainText('基本概念')
    await page
      .getByRole('button', { name: 'Save current filters as deck' })
      .click()
    const deckDialog = page.getByRole('dialog', { name: 'Create deck' })
    await expect(deckDialog).toBeVisible()
    await expect(
      deckDialog.getByRole('button', { name: 'Include: 基本概念' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(deckDialog).toBeHidden()

    await page.getByRole('button', { name: 'Open keyword search' }).click()
    await expect(page.getByLabel('Active filters')).toContainText('基本概念')
    await page.getByRole('button', { name: 'Clear all filters' }).click()
    await expect(
      page.getByRole('textbox', { name: 'Keyword search' }),
    ).toBeHidden()
    await expect(page.getByLabel('Active filters')).toBeHidden()

    // 2. モバイル幅で新規付箋を作成して表示されること
    const mobileNote = 'E2E モバイルビューポート付箋'
    await createNote(page, { content: mobileNote })
    await expect(noteCardByText(page, mobileNote)).toBeVisible()

    // 3. 連結済みサンプル付箋のフォーカスビューを開閉できること
    const chainNote = noteCardByText(page, 'Chain と Focus')
    await chainNote.click()

    const focusDialog = page.getByRole('dialog', {
      name: 'Focus',
    })
    await expect(focusDialog).toBeVisible()

    await focusDialog.getByRole('button', { name: 'Close focus' }).click()
    await expect(focusDialog).toBeHidden()
  })
})
