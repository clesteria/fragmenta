import { expect, test } from '@playwright/test'
import {
  createNote,
  ensureNoteSelected,
  gotoApp,
  noteCardByText,
} from './helpers'

test.describe('データエクスポート・インポート', () => {
  test('ZIP エクスポート→データ削除→ZIP 再インポートで復元できる', async ({
    page,
  }, testInfo) => {
    await gotoApp(page)

    const uniqueNote = 'E2E ZIP 往復復元テスト付箋'
    await createNote(page, { content: uniqueNote })
    await expect(noteCardByText(page, uniqueNote)).toBeVisible()

    // 1. ZIP エクスポートを実行し、拡張子付きの一時ファイルとして保存
    await page.getByRole('button', { name: '表示・操作メニュー' }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'ZIP', exact: true }).click(),
    ])
    const zipPath = testInfo.outputPath(download.suggestedFilename())
    await download.saveAs(zipPath)
    await page.keyboard.press('Escape')

    // 2. 付箋を削除（元データから消す）
    await ensureNoteSelected(noteCardByText(page, uniqueNote))
    await page.getByRole('button', { name: '削除', exact: true }).click()
    const confirmDelete = page.getByRole('dialog')
    await expect(confirmDelete).toBeVisible()
    await confirmDelete.getByRole('button', { name: '削除する' }).click()
    await expect(noteCardByText(page, uniqueNote)).toHaveCount(0)

    // 3. エクスポートした ZIP をインポートして復元
    await page.getByRole('button', { name: '表示・操作メニュー' }).click()
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .getByRole('button', { name: 'ZIP または JSON ファイルをインポート' })
        .click(),
    ])
    await fileChooser.setFiles(zipPath)

    const importDialog = page.getByRole('dialog', {
      name: 'データをインポートしますか？',
    })
    await expect(importDialog).toBeVisible()
    await importDialog.getByRole('button', { name: 'インポートを実行' }).click()
    await expect(importDialog).toBeHidden()

    await expect(noteCardByText(page, uniqueNote)).toBeVisible()
  })

  test('JSON エクスポート→削除→JSON インポートと破損 JSON エラーを検証できる', async ({
    page,
  }, testInfo) => {
    await gotoApp(page)

    const uniqueNote = 'E2E JSON 往復復元テスト付箋'
    await createNote(page, { content: uniqueNote })
    await expect(noteCardByText(page, uniqueNote)).toBeVisible()

    // 1. ワークスペース JSON をエクスポート
    await page.getByRole('button', { name: '表示・操作メニュー' }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'JSON', exact: true }).click(),
    ])
    const jsonPath = testInfo.outputPath(download.suggestedFilename())
    await download.saveAs(jsonPath)
    await page.keyboard.press('Escape')

    // 2. 破損 JSON（インライン Buffer）をインポートするとエラーダイアログが出て既存データは残ること
    await page.getByRole('button', { name: '表示・操作メニュー' }).click()
    const [brokenChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .getByRole('button', { name: 'ZIP または JSON ファイルをインポート' })
        .click(),
    ])
    await brokenChooser.setFiles({
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{ invalid json', 'utf-8'),
    })

    const errorDialog = page.getByRole('dialog', { name: 'インポートエラー' })
    await expect(errorDialog).toBeVisible()
    await expect(errorDialog).toContainText('データのインポートに失敗しました')
    await errorDialog.getByRole('button', { name: '閉じる' }).click()
    await expect(errorDialog).toBeHidden()
    await expect(noteCardByText(page, uniqueNote)).toBeVisible()

    // 3. 付箋を削除してから正常 JSON をインポートして復元
    await ensureNoteSelected(noteCardByText(page, uniqueNote))
    await page.getByRole('button', { name: '削除', exact: true }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: '削除する' })
      .click()
    await expect(noteCardByText(page, uniqueNote)).toHaveCount(0)

    await page.getByRole('button', { name: '表示・操作メニュー' }).click()
    const [restoreChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .getByRole('button', { name: 'ZIP または JSON ファイルをインポート' })
        .click(),
    ])
    await restoreChooser.setFiles(jsonPath)

    const importDialog = page.getByRole('dialog', {
      name: 'データをインポートしますか？',
    })
    await expect(importDialog).toBeVisible()
    await importDialog.getByRole('button', { name: 'インポートを実行' }).click()
    await expect(importDialog).toBeHidden()

    await expect(noteCardByText(page, uniqueNote)).toBeVisible()
  })
})
