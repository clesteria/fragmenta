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
      .getByPlaceholder('Markdown で本文を入力（200文字以内）...')
      .fill(noteContent)

    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      createDialog.getByRole('button', { name: /画像を選択/ }).click(),
    ])
    await fileChooser.setFiles({
      name: 'tiny.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    })

    await expect(
      createDialog.getByRole('img', { name: '添付画像プレビュー' }),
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
    // 画像プレビュー上ではなく本文テキストをクリックしてカードを選択する
    await card.getByText(noteContent).click()
    await expect(card).toHaveAccessibleName('Selected card')
    await page.getByRole('button', { name: 'Edit card' }).click()
    const editDialog = page.getByRole('dialog', { name: 'Edit card' })
    await expect(editDialog).toBeVisible()

    await editDialog.getByRole('button', { name: '画像を削除' }).click()
    await expect(
      editDialog.getByRole('img', { name: '添付画像プレビュー' }),
    ).toHaveCount(0)
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()

    await expect(
      card.getByRole('button', { name: 'Expand attached image' }),
    ).toHaveCount(0)
  })
})
