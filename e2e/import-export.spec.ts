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
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'ZIP', exact: true }).click(),
    ])
    const zipPath = testInfo.outputPath(download.suggestedFilename())
    await download.saveAs(zipPath)
    await page.keyboard.press('Escape')

    // 2. 付箋を削除（元データから消す）
    await ensureNoteSelected(noteCardByText(page, uniqueNote))
    await page.getByRole('button', { name: 'Delete card', exact: true }).click()
    const confirmDelete = page.getByRole('dialog')
    await expect(confirmDelete).toBeVisible()
    await confirmDelete.getByRole('button', { name: 'Delete' }).click()
    await expect(noteCardByText(page, uniqueNote)).toHaveCount(0)

    // 3. エクスポートした ZIP をインポートして復元
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [fileChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .getByRole('button', { name: 'Import ZIP or JSON file' })
        .click(),
    ])
    await fileChooser.setFiles(zipPath)

    const importDialog = page.getByRole('dialog', {
      name: 'Confirm',
    })
    await expect(importDialog).toBeVisible()
    await importDialog.getByRole('button', { name: 'Import' }).click()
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
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'JSON', exact: true }).click(),
    ])
    const jsonPath = testInfo.outputPath(download.suggestedFilename())
    await download.saveAs(jsonPath)
    await page.keyboard.press('Escape')

    // 2. 破損 JSON（インライン Buffer）をインポートするとエラーダイアログが出て既存データは残ること
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [brokenChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .getByRole('button', { name: 'Import ZIP or JSON file' })
        .click(),
    ])
    await brokenChooser.setFiles({
      name: 'broken.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{ invalid json', 'utf-8'),
    })

    const errorDialog = page.getByRole('dialog', { name: 'Import error' })
    await expect(errorDialog).toBeVisible()
    await expect(errorDialog).toContainText('Failed to parse JSON file')
    await errorDialog.getByRole('button', { name: 'Close' }).click()
    await expect(errorDialog).toBeHidden()
    await expect(noteCardByText(page, uniqueNote)).toBeVisible()

    // 3. 付箋を削除してから正常 JSON をインポートして復元
    await ensureNoteSelected(noteCardByText(page, uniqueNote))
    await page.getByRole('button', { name: 'Delete card', exact: true }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click()
    await expect(noteCardByText(page, uniqueNote)).toHaveCount(0)

    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [restoreChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .getByRole('button', { name: 'Import ZIP or JSON file' })
        .click(),
    ])
    await restoreChooser.setFiles(jsonPath)

    const importDialog = page.getByRole('dialog', {
      name: 'Confirm',
    })
    await expect(importDialog).toBeVisible()
    await importDialog.getByRole('button', { name: 'Import' }).click()
    await expect(importDialog).toBeHidden()

    await expect(noteCardByText(page, uniqueNote)).toBeVisible()
  })

  test('画像付き付箋を ZIP / JSON エクスポート→削除→再インポートして画像が復元・描画される', async ({
    page,
  }, testInfo) => {
    const TINY_PNG_BUFFER = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    )

    await gotoApp(page)

    const noteContent = 'E2E 画像付き往復インポートテスト付箋'
    await page.getByRole('button', { name: 'New card' }).click()
    const createDialog = page.getByRole('dialog', {
      name: 'New card',
    })
    await expect(createDialog).toBeVisible()
    await createDialog
      .getByPlaceholder('Enter body in Markdown (max 200 characters)...')
      .fill(noteContent)

    const [imgChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      createDialog.getByRole('button', { name: /Select image/ }).click(),
    ])
    await imgChooser.setFiles({
      name: 'tiny-roundtrip.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    })
    await expect(
      createDialog.getByRole('img', { name: 'Attachment preview' }),
    ).toBeVisible()
    await createDialog.getByRole('button', { name: 'Create card' }).click()
    await expect(createDialog).toBeHidden()

    const card = noteCardByText(page, noteContent)
    await expect(
      card.getByRole('button', { name: 'Expand attached image' }),
    ).toBeVisible()

    // 1. ZIP と JSON を両方エクスポート
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [zipDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'ZIP', exact: true }).click(),
    ])
    const zipPath = testInfo.outputPath(zipDownload.suggestedFilename())
    await zipDownload.saveAs(zipPath)

    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'JSON', exact: true }).click(),
    ])
    const jsonPath = testInfo.outputPath(jsonDownload.suggestedFilename())
    await jsonDownload.saveAs(jsonPath)
    await page.keyboard.press('Escape')

    // 2. 付箋を削除して画像参照とローカル画像 Blob を消す
    await card.getByText(noteContent).click()
    await expect(card).toHaveAccessibleName('Selected card')
    await page.getByRole('button', { name: 'Delete card', exact: true }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click()
    await expect(noteCardByText(page, noteContent)).toHaveCount(0)

    // 3. ZIP インポートで復元し、リロード後も画像が描画されることを確認
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [zipImportChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .getByRole('button', { name: 'Import ZIP or JSON file' })
        .click(),
    ])
    await zipImportChooser.setFiles(zipPath)
    const zipImportDialog = page.getByRole('dialog', {
      name: 'Confirm',
    })
    await zipImportDialog
      .getByRole('button', { name: 'Import' })
      .click()
    await expect(zipImportDialog).toBeHidden()

    await page.reload()
    const restoredByZip = noteCardByText(page, noteContent)
    await expect(
      restoredByZip.getByRole('button', { name: 'Expand attached image' }),
    ).toBeVisible()

    // 4. 再度削除してから JSON インポートでも画像が復元・ライトボックス描画されることを確認
    await restoredByZip.getByText(noteContent).click()
    await page.getByRole('button', { name: 'Delete card', exact: true }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click()
    await expect(noteCardByText(page, noteContent)).toHaveCount(0)

    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [jsonImportChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page
        .getByRole('button', { name: 'Import ZIP or JSON file' })
        .click(),
    ])
    await jsonImportChooser.setFiles(jsonPath)
    const jsonImportDialog = page.getByRole('dialog', {
      name: 'Confirm',
    })
    await jsonImportDialog
      .getByRole('button', { name: 'Import' })
      .click()
    await expect(jsonImportDialog).toBeHidden()

    const restoredByJson = noteCardByText(page, noteContent)
    const expandBtn = restoredByJson.getByRole('button', {
      name: 'Expand attached image',
    })
    await expect(expandBtn).toBeVisible()
    await expandBtn.click()
    const lightboxImg = page.getByRole('img', { name: 'Expanded attachment' })
    await expect(lightboxImg).toBeVisible()
    await expect
      .poll(() =>
        lightboxImg.evaluate(
          (el) => (el as unknown as { naturalWidth: number }).naturalWidth,
        ),
      )
      .toBeGreaterThan(0)
    await page.getByRole('button', { name: 'Close image lightbox' }).click()
  })
})
