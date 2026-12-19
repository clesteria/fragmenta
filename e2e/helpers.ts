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
 * 付箋カードが未選択なら Cmd / Ctrl + クリックで選択状態にする。
 */
export async function ensureNoteSelected(card: Locator): Promise<void> {
  if ((await card.getAttribute('aria-label')) !== 'Selected card') {
    await card.click({ modifiers: ['ControlOrMeta'] })
  }
  await expect(card).toHaveAccessibleName('Selected card')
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
  await page.getByRole('button', { name: 'New card' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()

  await dialog
    .getByPlaceholder('Enter body in Markdown (max 256 visible characters)...')
    .fill(options.content)

  if (options.tags && options.tags.length > 0) {
    const tagInput = dialog.getByPlaceholder('Add tag...')
    for (const tag of options.tags) {
      await tagInput.fill(tag)
      await tagInput.press('Enter')
    }
  }

  if (options.colorLabel) {
    await dialog
      .getByRole('radio', { name: `Card color: ${options.colorLabel}` })
      .click()
  }

  await dialog.getByRole('button', { name: 'Create card' }).click()
  await expect(dialog).toBeHidden()

  if (options.pinned) {
    const createdCard = noteCardByText(page, options.content)
    await expect(createdCard).toBeVisible()
    await ensureNoteSelected(createdCard)
    await page
      .getByRole('button', { name: 'Pin selected cards', exact: true })
      .click()
    await expect(createdCard.getByLabel('Pinned')).toBeVisible()
    if ((await createdCard.getAttribute('aria-label')) === 'Selected card') {
      await createdCard.click()
      await expect(createdCard).not.toHaveAccessibleName('Selected card')
    }
  }
}
