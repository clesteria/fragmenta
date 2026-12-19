import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('モーダルスタックとキーボード操作', () => {
  test('Esc で最前面レイヤのみ閉じ、Cmd/Ctrl+Enter で保存できる', async ({
    page,
  }) => {
    await gotoApp(page)

    const noteContent = 'E2Eキーボード保存テスト'
    await createNote(page, { content: noteContent })

    // 1. 編集モーダルを開く
    await noteCardByText(page, noteContent).click()
    await page.getByRole('button', { name: 'Edit card' }).click()

    const editDialog = page.getByRole('dialog', { name: 'Edit card' })
    await expect(editDialog).toBeVisible()

    // 2. 未保存の変更を加えて「閉じる」を押し、破棄確認ダイアログを重ねる（2段モーダルスタック）
    const updatedContent = 'E2Eキーボード保存テスト（更新済み）'
    const textarea = editDialog.getByPlaceholder(
      'Enter body in Markdown (max 256 visible characters)...',
    )
    await textarea.fill(updatedContent)
    await editDialog.getByRole('button', { name: 'Close' }).click()

    const discardDialog = page.getByRole('dialog', {
      name: 'Confirm',
    })
    await expect(discardDialog).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(2)

    // 3. Esc 1回目: 最前面の破棄確認ダイアログのみ閉じ、編集モーダルは開いたまま
    await page.keyboard.press('Escape')
    await expect(discardDialog).toBeHidden()
    await expect(editDialog).toBeVisible()

    // 4. Cmd/Ctrl+Enter で保存できること
    await textarea.press('ControlOrMeta+Enter')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    await expect(noteCardByText(page, updatedContent)).toBeVisible()
  })

  test('入力欄フォーカス中にグローバルショートカットが誤発火しない', async ({
    page,
  }) => {
    await gotoApp(page)

    // 1. 検索入力欄にフォーカス中に 'n' や '?' をタイプしても新規作成やヘルプが開かないこと
    await page.getByRole('button', { name: 'Open keyword search' }).click()
    const searchInput = page.getByRole('textbox', { name: 'Keyword search' })
    await searchInput.click()
    await searchInput.type('n?')

    await expect(searchInput).toHaveValue('n?')
    await expect(page.getByRole('dialog')).toHaveCount(0)

    // 2. 検索をクリアしてから、モーダル内の本文入力欄でも 'n' や '?' が入力として扱われること
    await page.getByRole('button', { name: 'Clear search and close' }).click()
    await page.getByRole('button', { name: 'New card' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    const textarea = dialog.getByPlaceholder(
      'Enter body in Markdown (max 256 visible characters)...',
    )
    await textarea.click()
    await textarea.type('n/?')
    await expect(textarea).toHaveValue('n/?')
    await expect(page.getByRole('dialog')).toHaveCount(1)

    // 未保存変更があるため Esc で破棄確認ダイアログが開き、「破棄して閉じる」で全て閉じること
    await page.keyboard.press('Escape')
    const discardDialog = page.getByRole('dialog', {
      name: 'Confirm',
    })
    await expect(discardDialog).toBeVisible()
    await discardDialog
      .getByRole('button', { name: 'Discard and close' })
      .click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})
