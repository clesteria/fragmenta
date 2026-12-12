import { expect, test } from '@playwright/test'
import {
  createNote,
  ensureNoteSelected,
  gotoApp,
  noteCardByText,
} from './helpers'

test.describe('ノート CRUD と永続化', () => {
  test('新規作成・リロード永続化・編集・ピン留め・削除・Undo で復元できる', async ({
    page,
  }) => {
    await gotoApp(page)

    const initialContent = 'E2Eテスト新規付箋です'
    const updatedContent = 'E2Eテスト編集後の付箋です'

    // 1. 新規作成（本文・タグ・カラー）
    await createNote(page, {
      content: initialContent,
      tags: ['E2E検証タグ'],
      colorLabel: 'Green',
    })

    const createdCard = noteCardByText(page, initialContent)
    await expect(createdCard).toBeVisible()
    await expect(createdCard).toContainText('E2E検証タグ')

    // 2. リロード後も永続化されていること
    await page.reload()
    const reloadedCard = noteCardByText(page, initialContent)
    await expect(reloadedCard).toBeVisible()
    await expect(reloadedCard).toContainText('E2E検証タグ')

    // 3. 選択して編集＋ピン留め
    await reloadedCard.click()
    await page.getByRole('button', { name: 'Edit card' }).click()

    const editDialog = page.getByRole('dialog')
    await expect(editDialog).toBeVisible()
    await editDialog
      .getByPlaceholder('Enter body in Markdown (max 200 characters)...')
      .fill(updatedContent)
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()

    const editedCard = noteCardByText(page, updatedContent)
    await expect(editedCard).toBeVisible()
    await ensureNoteSelected(editedCard)
    await page.getByRole('button', { name: 'Pin card', exact: true }).click()
    await expect(editedCard.getByLabel('Pinned')).toBeVisible()

    // ピン留めセクション内に配置されていること
    const pinnedSection = page.getByRole('region', {
      name: 'Pinned cards',
    })
    await expect(
      pinnedSection.getByRole('article').filter({ hasText: updatedContent }),
    ).toBeVisible()

    // 4. 削除して確認ダイアログで確定
    await ensureNoteSelected(editedCard)
    await page.getByRole('button', { name: 'Delete card', exact: true }).click()

    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: 'Delete' }).click()
    await expect(confirmDialog).toBeHidden()

    await expect(noteCardByText(page, updatedContent)).toHaveCount(0)

    // 5. Undo トーストから復元できること
    const undoStatus = page.getByRole('status').filter({ hasText: 'Undo' })
    await expect(undoStatus).toBeVisible()
    await undoStatus.getByRole('button', { name: 'Undo' }).click()

    await expect(noteCardByText(page, updatedContent)).toBeVisible()

    // リロード後も復元状態が保持されていること
    await page.reload()
    await expect(noteCardByText(page, updatedContent)).toBeVisible()
  })
})
