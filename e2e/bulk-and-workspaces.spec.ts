import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('一括操作・ワークスペース', () => {
  test('一括選択バーでタグ追加・ピン留め・一括削除ができる', async ({
    page,
  }) => {
    await gotoApp(page)

    const noteA = 'E2E一括操作ノートA'
    const noteB = 'E2E一括操作ノートB'

    await createNote(page, { content: noteA })
    await createNote(page, { content: noteB })

    const cardA = noteCardByText(page, noteA)
    const cardB = noteCardByText(page, noteB)

    // 1. Cmd / Ctrl + クリックで選択モードへ入り、2件目を追加選択して一括操作バーを出す
    await cardA.click({ modifiers: ['ControlOrMeta'] })
    await cardB.click()

    await expect(cardA).toHaveAccessibleName('Selected card')
    await expect(cardB).toHaveAccessibleName('Selected card')

    // 2. 一括タグ追加
    await page.getByRole('button', { name: 'Add tag' }).click()
    await page.getByPlaceholder('Enter tag name...').fill('一括タグ')
    await page.getByRole('button', { name: 'Add', exact: true }).click()

    await expect(cardA).toContainText('一括タグ')
    await expect(cardB).toContainText('一括タグ')

    // 3. 一括ピン留め
    await page
      .getByRole('button', { name: 'Pin selected cards', exact: true })
      .click()
    const pinnedSection = page.getByRole('region', {
      name: 'Pinned cards',
    })
    await expect(
      pinnedSection.getByRole('article').filter({ hasText: noteA }),
    ).toBeVisible()
    await expect(
      pinnedSection.getByRole('article').filter({ hasText: noteB }),
    ).toBeVisible()

    // 4. 一括削除と確定
    await page.getByRole('button', { name: 'Delete selected cards' }).click()
    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: 'Delete' }).click()
    await expect(confirmDialog).toBeHidden()

    await expect(noteCardByText(page, noteA)).toHaveCount(0)
    await expect(noteCardByText(page, noteB)).toHaveCount(0)
  })

  test('ワークスペースを切り替えられる', async ({ page }) => {
    await gotoApp(page)

    // 初期ワークスペース（使い方・基本操作）の付箋が表示されていること
    await expect(noteCardByText(page, 'fragmenta の基本概念')).toBeVisible()

    // ワークスペースを切り替え（「日常ログ（マイクロブログ例）」へ）
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page
      .getByRole('menuitemradio', { name: /日常ログ（マイクロブログ例）/ })
      .click()

    // 切り替わり後のワークスペース固有の付箋が表示され、元の付箋が消えること
    await expect(noteCardByText(page, 'fragmenta の基本概念')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toContainText('日常ログ（マイクロブログ例）')
    await expect(page.getByRole('article').first()).toBeVisible()
  })
})
