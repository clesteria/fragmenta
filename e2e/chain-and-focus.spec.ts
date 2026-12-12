import { expect, test } from '@playwright/test'
import {
  createNote,
  ensureNoteSelected,
  gotoApp,
  noteCardByText,
} from './helpers'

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

    // 2. 親ノートを編集して子ノートを検索・連結
    await ensureNoteSelected(noteCardByText(page, parentText))
    await page.getByRole('button', { name: 'Edit card' }).click()

    const editDialog = page.getByRole('dialog')
    await expect(editDialog).toBeVisible()
    await editDialog
      .getByPlaceholder('Search existing cards to link...')
      .fill(childText)
    await editDialog.getByRole('button', { name: childText }).click()
    await expect(editDialog.getByLabel('Unlink chain')).toHaveCount(1)
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()

    // 3. 親ノートを選択しフォーカスビューを開く
    await ensureNoteSelected(noteCardByText(page, parentText))
    await page.getByRole('button', { name: 'Open focus' }).click()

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

    await ensureNoteSelected(noteCardByText(page, parentText))
    await page.getByRole('button', { name: 'Edit card' }).click()
    const unlinkDialog = page.getByRole('dialog')
    await expect(unlinkDialog).toBeVisible()
    await unlinkDialog.getByRole('button', { name: 'Unlink chain' }).click()
    await expect(unlinkDialog.getByLabel('Unlink chain')).toHaveCount(0)
    await unlinkDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(unlinkDialog).toBeHidden()

    // リロード後も連結解除が保持されていること（フォーカスビューを開いても子ノートが出ない）
    await page.reload()
    await ensureNoteSelected(noteCardByText(page, parentText))
    await page.getByRole('button', { name: 'Open focus' }).click()
    const verifyDialog = page.getByRole('dialog')
    await expect(verifyDialog).toBeVisible()
    await expect(verifyDialog).not.toContainText(childText)
  })
})
