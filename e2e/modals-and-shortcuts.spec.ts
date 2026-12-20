import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

// 1x1 透過 PNG バイナリ
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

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

  test('メインカラム内カード補助要素と関連カードの本文リンクは Tab 対象外で、フォーカスビュー内は Tab 対象のままになる', async ({
    page,
  }) => {
    await gotoApp(page)

    const sharedTag = 'e2e-tab-focus-tag'
    const mainCardText = 'E2E Tabフォーカス親カード'
    const relatedCardText = 'E2E Tabフォーカス関連カード'

    // 1. タグ・Markdown リンク・添付画像を持つカードを作成
    await page.getByRole('button', { name: 'New card' }).click()
    const createDialog = page.getByRole('dialog', { name: 'New card' })
    await expect(createDialog).toBeVisible()
    await createDialog
      .getByPlaceholder('Enter body in Markdown (max 256 visible characters)...')
      .fill(`${mainCardText} [Example](https://example.com)`)
    const tagInput = createDialog.getByPlaceholder('Add tag...')
    await tagInput.fill(sharedTag)
    await tagInput.press('Enter')
    const [imageChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      createDialog.getByRole('button', { name: /Select image/ }).click(),
    ])
    await imageChooser.setFiles({
      name: 'tiny.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    })
    await expect(
      createDialog.getByRole('img', { name: 'Attachment preview' }),
    ).toBeVisible()
    await createDialog.getByRole('button', { name: 'Create card' }).click()
    await expect(createDialog).toBeHidden()

    // 2. 同じタグと Markdown リンクを持つ関連カードを作成
    await createNote(page, {
      content: `${relatedCardText} [Related](https://example.org)`,
      tags: [sharedTag],
    })

    // 3. メインカラム上のタグ・リンク・添付画像拡大ボタンが tabindex="-1" であること
    const mainCard = noteCardByText(page, mainCardText)
    await expect(mainCard).toBeVisible()
    const mainTagBtn = mainCard.getByRole('button', {
      name: sharedTag,
      exact: true,
    })
    const mainLink = mainCard.getByRole('link', { name: 'Example' })
    const mainImageExpandBtn = mainCard.getByRole('button', {
      name: 'Expand attached image',
    })
    await expect(mainTagBtn).toHaveAttribute('tabindex', '-1')
    await expect(mainLink).toHaveAttribute('tabindex', '-1')
    await expect(mainImageExpandBtn).toHaveAttribute('tabindex', '-1')

    // 4. マウスクリック（タグフィルタ・画像拡大）は従来通り動作すること
    await mainTagBtn.click()
    await expect(
      page.getByRole('button', { name: `Clear tag filter: ${sharedTag}` }),
    ).toBeVisible()
    await page
      .getByRole('button', { name: `Clear tag filter: ${sharedTag}` })
      .click()

    await mainImageExpandBtn.click()
    const closeLightbox = page.getByRole('button', {
      name: 'Close image lightbox',
    })
    await expect(closeLightbox).toBeVisible()
    await closeLightbox.click()
    await expect(closeLightbox).toBeHidden()

    // 5. フォーカスビュー内のカード要素は Tab 対象のまま、関連カード内リンクは tabindex="-1" であること
    await mainCard.getByText(mainCardText).click()
    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()

    const focusCard = focusDialog.getByRole('article').filter({
      hasText: mainCardText,
    })
    await expect(
      focusCard.getByRole('button', { name: sharedTag, exact: true }),
    ).not.toHaveAttribute('tabindex', '-1')
    await expect(
      focusCard.getByRole('link', { name: 'Example' }),
    ).not.toHaveAttribute('tabindex', '-1')
    await expect(
      focusCard.getByRole('button', { name: 'Expand attached image' }),
    ).not.toHaveAttribute('tabindex', '-1')

    const relatedBtn = focusDialog.getByRole('button', {
      name: /Related cards \(1\)/,
    })
    await expect(relatedBtn).toBeVisible()
    await relatedBtn.click()
    const relatedLink = focusDialog.getByRole('link', { name: 'Related' })
    await expect(relatedLink).toBeVisible()
    await expect(relatedLink).toHaveAttribute('tabindex', '-1')
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await expect(focusDialog).toBeHidden()

    // 6. 画像 Blob を削除してリロードし、画像リトライボタンの tabindex を検証
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('fragmenta_images_v1', 1)
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction('images', 'readwrite')
          tx.objectStore('images').clear()
          tx.oncomplete = () => {
            db.close()
            resolve()
          }
          tx.onerror = () => {
            db.close()
            reject(tx.error)
          }
        }
      })
    })
    await page.reload()

    const missingCard = noteCardByText(page, mainCardText)
    await expect(missingCard).toBeVisible()
    const mainRetryBtn = missingCard.getByRole('button', {
      name: 'Failed to load image. Click to retry',
    })
    await expect(mainRetryBtn).toBeVisible()
    await expect(mainRetryBtn).toHaveAttribute('tabindex', '-1')

    await missingCard.getByText(mainCardText).click()
    const retryFocusDialog = page.getByRole('dialog')
    await expect(retryFocusDialog).toBeVisible()
    const focusRetryBtn = retryFocusDialog.getByRole('button', {
      name: 'Failed to load image. Click to retry',
    })
    await expect(focusRetryBtn).toBeVisible()
    await expect(focusRetryBtn).not.toHaveAttribute('tabindex', '-1')
  })
})
