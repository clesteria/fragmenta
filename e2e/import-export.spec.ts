import { expect, test } from '@playwright/test'
import {
  createNote,
  ensureNoteSelected,
  gotoApp,
  noteCardByText,
} from './helpers'

test.describe('データエクスポート・インポート', () => {
  test('.json.gz エクスポート→削除→.json.gz インポートと破損ファイルエラーを検証できる', async ({
    page,
  }, testInfo) => {
    await gotoApp(page)

    const uniqueNote = 'E2E .json.gz 往復復元テスト付箋'
    await createNote(page, { content: uniqueNote })
    await expect(noteCardByText(page, uniqueNote)).toBeVisible()

    // 1. ワークスペース .json.gz をエクスポート
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export workspace (.json.gz)' }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/\.json\.gz$/)
    const gzPath = testInfo.outputPath(download.suggestedFilename())
    await download.saveAs(gzPath)
    await page.keyboard.press('Escape')

    // 2. 破損ファイル（インライン Buffer）をインポートするとエラーモーダルは出ず、
    //    StatusToast(role="alert") と Notifications ベル常駐通知に表示されて個別 Dismiss できること
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [brokenChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: 'Import workspace (.json.gz)' }).click(),
    ])
    await brokenChooser.setFiles({
      name: 'broken.json.gz',
      mimeType: 'application/gzip',
      buffer: Buffer.from('not-valid-gzip', 'utf-8'),
    })

    await expect(
      page.getByRole('dialog', { name: 'Import error' }),
    ).toHaveCount(0)
    const alertToast = page.getByRole('alert')
    await expect(alertToast).toBeVisible()
    await alertToast.getByRole('button', { name: 'Close notification' }).click()
    await expect(alertToast).toBeHidden()

    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await page.getByRole('button', { name: 'Notifications' }).click()
    const notificationDialog = page.getByRole('dialog', {
      name: 'Notification list',
    })
    await expect(notificationDialog).toBeVisible()
    await expect(notificationDialog).toContainText(
      /Failed to read gzip file|gzip ファイルの読み込みに失敗しました/,
    )
    await notificationDialog
      .getByRole('button', { name: 'Dismiss notification' })
      .first()
      .click()
    await expect(notificationDialog).toBeHidden()
    await expect(noteCardByText(page, uniqueNote)).toBeVisible()

    // 3. 付箋を削除してから正常 .json.gz をインポートして復元
    await ensureNoteSelected(noteCardByText(page, uniqueNote))
    await page.getByRole('button', { name: 'Delete selected cards' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click()
    await expect(noteCardByText(page, uniqueNote)).toHaveCount(0)

    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [restoreChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: 'Import workspace (.json.gz)' }).click(),
    ])
    await restoreChooser.setFiles(gzPath)

    const importDialog = page.getByRole('dialog', {
      name: 'Confirm',
    })
    await expect(importDialog).toBeVisible()
    await importDialog.getByRole('button', { name: 'Import' }).click()
    await expect(importDialog).toBeHidden()

    await expect(noteCardByText(page, uniqueNote)).toBeVisible()
  })

  test('画像付き付箋を .json.gz エクスポート→削除→再インポートして画像が復元・ライトボックス描画される', async ({
    page,
  }, testInfo) => {
    const TINY_PNG_BUFFER = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64',
    )

    await gotoApp(page)

    const noteContent = 'E2E 画像付き .json.gz 往復インポートテスト付箋'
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

    // 1. .json.gz エクスポート
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [gzDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export workspace (.json.gz)' }).click(),
    ])
    const gzPath = testInfo.outputPath(gzDownload.suggestedFilename())
    await gzDownload.saveAs(gzPath)
    await page.keyboard.press('Escape')

    // 2. 付箋を削除して画像参照とローカル画像 Blob を消す
    await card.getByText(noteContent).click({ modifiers: ['ControlOrMeta'] })
    await expect(card).toHaveAccessibleName('Selected card')
    await page.getByRole('button', { name: 'Delete selected cards' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click()
    await expect(noteCardByText(page, noteContent)).toHaveCount(0)

    // 3. .json.gz インポートで復元し、リロード後も画像・ライトボックスが描画されることを確認
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const [gzImportChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      page.getByRole('button', { name: 'Import workspace (.json.gz)' }).click(),
    ])
    await gzImportChooser.setFiles(gzPath)
    const gzImportDialog = page.getByRole('dialog', {
      name: 'Confirm',
    })
    await gzImportDialog.getByRole('button', { name: 'Import' }).click()
    await expect(gzImportDialog).toBeHidden()

    await page.reload()
    const restored = noteCardByText(page, noteContent)
    const expandBtn = restored.getByRole('button', {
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

  test('Workspace 管理モーダルから全ワークスペースの .json.gz を連続エクスポートできる', async ({
    page,
  }) => {
    await gotoApp(page)

    // 1. ワークスペース管理モーダルを開く
    await page.getByRole('button', { name: /Switch workspace/ }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()

    // 2. 全ワークスペースエクスポートを実行し、ダウンロードが発生すること
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      wsDialog
        .getByRole('button', { name: 'Export all workspaces (.json.gz)' })
        .click(),
    ])
    expect(download.suggestedFilename()).toMatch(/\.json\.gz$/)
  })
})
