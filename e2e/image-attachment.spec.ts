import { expect, test } from '@playwright/test'
import { gotoApp, noteCardByText } from './helpers'

// 1x1 透過 PNG バイナリ
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

test.describe('画像添付・プレビュー・ライトボックス', () => {
  test('メモリ生成 PNG を添付・プレビュー・ライトボックス拡大・削除できる', async ({
    page,
  }) => {
    await gotoApp(page)

    const noteContent = 'E2E 画像添付テスト付箋'

    // 1. 新規付箋作成モーダルを開き画像を添付
    await page.getByRole('button', { name: 'New card' }).click()
    const createDialog = page.getByRole('dialog', {
      name: 'New card',
    })
    await expect(createDialog).toBeVisible()

    await createDialog
      .getByPlaceholder(
        'Enter body in Markdown (max 256 visible characters)...',
      )
      .fill(noteContent)

    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      createDialog.getByRole('button', { name: /Select image/ }).click(),
    ])
    await fileChooser.setFiles({
      name: 'tiny.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    })

    await expect(
      createDialog.getByRole('img', { name: 'Attachment preview' }),
    ).toBeVisible()
    await createDialog.getByRole('button', { name: 'Create card' }).click()
    await expect(createDialog).toBeHidden()

    // 2. カード上で画像が表示され、クリックでライトボックスが開くこと
    const card = noteCardByText(page, noteContent)
    await expect(card).toBeVisible()
    const expandButton = card.getByRole('button', {
      name: 'Expand attached image',
    })
    await expect(expandButton).toBeVisible()
    await expandButton.click()

    const closeLightbox = page.getByRole('button', {
      name: 'Close image lightbox',
    })
    await expect(closeLightbox).toBeVisible()
    await closeLightbox.click()
    await expect(closeLightbox).toBeHidden()

    // 3. 編集モーダルから画像を削除し、カードから画像が消えること
    // 画像プレビュー上ではなく本文テキストをクリックしてフォーカスビューを開き、編集する
    await card.getByText(noteContent).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Edit card' })
      .click()
    const editDialog = page.getByRole('dialog', { name: 'Edit card' })
    await expect(editDialog).toBeVisible()

    await editDialog.getByRole('button', { name: 'Remove image' }).click()
    await expect(
      editDialog.getByRole('img', { name: 'Attachment preview' }),
    ).toHaveCount(0)
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()
    const focusDialog = page.getByRole('dialog', { name: 'Focus' })
    await expect(focusDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(focusDialog).toBeHidden()

    await expect(
      card.getByRole('button', { name: 'Expand attached image' }),
    ).toHaveCount(0)
  })
})
