import { expect, type Locator, type Page } from '@playwright/test'

/**
 * アプリを開き、初期サンプルデータの描画完了まで待機する。
 */
export async function gotoApp(page: Page): Promise<void> {
  await page.goto('/')
  await expect(
    page.getByRole('article').filter({ hasText: 'fragmenta の基本概念' }),
  ).toBeVisible()
}

/**
 * 指定テキストを含む付箋カード（article）を返す。
 */
export function noteCardByText(page: Page, text: string | RegExp): Locator {
  return page.getByRole('article').filter({ hasText: text })
}

/**
 * 付箋カードが未選択ならクリックして選択状態にする。
 */
export async function ensureNoteSelected(card: Locator): Promise<void> {
  const isSelected = (await card.getAttribute('aria-selected')) === 'true'
  if (!isSelected) {
    await card.click()
  }
  await expect(card).toHaveAttribute('aria-selected', 'true')
}

/**
 * 付箋を新規作成して保存する。
 */
export async function createNote(
  page: Page,
  options: {
    content: string
    tags?: string[]
    colorLabel?: string
    pinned?: boolean
  },
): Promise<void> {
  await page.getByRole('button', { name: '新規追加' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()

  await dialog
    .getByPlaceholder('Markdown で本文を入力（200文字以内）...')
    .fill(options.content)

  if (options.tags && options.tags.length > 0) {
    const tagInput = dialog.getByPlaceholder('タグを追加...')
    for (const tag of options.tags) {
      await tagInput.fill(tag)
      await tagInput.press('Enter')
    }
  }

  if (options.colorLabel) {
    await dialog
      .getByRole('radio', { name: `付箋の色: ${options.colorLabel}` })
      .click()
  }

  await dialog.getByRole('button', { name: '付箋を作成' }).click()
  await expect(dialog).toBeHidden()

  if (options.pinned) {
    const createdCard = noteCardByText(page, options.content)
    await expect(createdCard).toBeVisible()
    await ensureNoteSelected(createdCard)
    await page.getByRole('button', { name: 'ピン留め', exact: true }).click()
    await expect(createdCard.getByLabel('ピン留め')).toBeVisible()
    if ((await createdCard.getAttribute('aria-selected')) === 'true') {
      await createdCard.click()
      await expect(createdCard).toHaveAttribute('aria-selected', 'false')
    }
  }
}
