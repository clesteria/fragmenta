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

    // タグをクリックして絞り込み（ドロワー内のタグ選択後に閉じて結果が見える）
    await page
      .getByRole('button', { name: /基本概念/ })
      .first()
      .click()
    if (await closeDrawerBtn.isVisible()) {
      await closeDrawerBtn.click()
    }
    await page.getByRole('button', { name: 'Open keyword search' }).click()
    await expect(page.getByLabel('Active filters')).toContainText(
      '基本概念',
    )
    await page.getByRole('button', { name: 'Clear all filters' }).click()
    await page.getByRole('button', { name: 'Close keyword search' }).click()

    // 2. モバイル幅で新規付箋を作成して表示されること
    const mobileNote = 'E2E モバイルビューポート付箋'
    await createNote(page, { content: mobileNote })
    await expect(noteCardByText(page, mobileNote)).toBeVisible()

    // 3. 連結済みサンプル付箋のフォーカスビューを開き、関連シート・閉じる操作が破綻しないこと
    const chainNote = noteCardByText(page, '連結（DAG）とフォーカスビュー')
    await chainNote.click()
    await page.getByRole('button', { name: 'Open focus' }).click()

    const focusDialog = page.getByRole('dialog', {
      name: 'Focus',
    })
    await expect(focusDialog).toBeVisible()

    await focusDialog
      .getByRole('button', { name: 'Close focus' })
      .click()
    await expect(focusDialog).toBeHidden()
  })
})
