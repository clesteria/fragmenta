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

    // 3. クリックでフォーカスビューを開いて編集＋選択モードからピン留め
    await reloadedCard.click()
    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()
    await focusDialog.getByRole('button', { name: 'Edit card' }).click()

    const editDialog = page.getByRole('dialog', { name: 'Edit card' })
    await expect(editDialog).toBeVisible()
    await editDialog
      .getByPlaceholder(
        'Enter body in Markdown (max 256 visible characters)...',
      )
      .fill(updatedContent)
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()
    await expect(focusDialog).toBeVisible()
    await expect(focusDialog).toContainText(updatedContent)
    await page.keyboard.press('Escape')
    await expect(focusDialog).toBeHidden()

    const editedCard = noteCardByText(page, updatedContent)
    await expect(editedCard).toBeVisible()
    await ensureNoteSelected(editedCard)
    await page
      .getByRole('button', { name: 'Pin selected cards', exact: true })
      .click()
    await expect(editedCard.getByLabel('Pinned')).toBeVisible()

    // 4. 削除して確認ダイアログで確定
    await ensureNoteSelected(editedCard)
    await page.getByRole('button', { name: 'Delete selected cards' }).click()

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

  test('レンダリング後可視文字数基準でカウント・超過ブロック・生テキスト物理上限が機能する', async ({
    page,
  }) => {
    await gotoApp(page)

    await page.getByRole('button', { name: 'New card' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    const textarea = dialog.getByPlaceholder(
      'Enter body in Markdown (max 256 visible characters)...',
    )
    const progressBar = dialog.getByRole('progressbar', {
      name: 'Visible character count',
    })
    const createButton = dialog.getByRole('button', { name: 'Create card' })

    // URL を含む Markdown リンクはラベル長のみカウントされ保存できる
    const longUrl = `https://example.com/${'a'.repeat(300)}`
    await textarea.fill(`[参考リンク](${longUrl})`)
    await expect(progressBar).toHaveAttribute('aria-valuenow', '5')
    await expect(progressBar).toContainText('5 / 256')
    await expect(createButton).toBeEnabled()

    // 256文字超過時はリアルタイムでエラー表示され保存できない（入力自体は切り詰められない）
    const overText = 'あ'.repeat(257)
    await textarea.fill(overText)
    await expect(textarea).toHaveValue(overText)
    await expect(progressBar).toHaveAttribute('aria-valuenow', '257')
    await expect(progressBar).toContainText('257 / 256')
    await expect(
      dialog.getByText('Exceeds 256-character visible limit'),
    ).toBeVisible()
    await expect(createButton).toBeDisabled()

    // 2,048文字超過時はハードガードで切り詰められ警告トーストが表示される（モーダル内に旧バナーは出ない）
    const overRawText = `[x](https://example.com/${'a'.repeat(2030)})`
    await textarea.fill(overRawText)
    const actualVal = await textarea.inputValue()
    expect(Array.from(actualVal).length).toBe(2048)
    const rawLimitNoticeText =
      'Truncated after exceeding the 2048-character raw limit'
    const rawLimitToast = page
      .getByRole('status')
      .filter({ hasText: rawLimitNoticeText })
    await expect(rawLimitToast).toHaveCount(1)
    await expect(dialog.getByText(rawLimitNoticeText)).toHaveCount(0)

    // 2,048文字到達後にさらに文字を追加入力しても 2,048 文字のまま増えず、トーストも連打・重複しないこと
    await textarea.pressSequentially('XYZ')
    expect(Array.from(await textarea.inputValue()).length).toBe(2048)
    await expect(rawLimitToast).toHaveCount(1)
  })

  test('Card 作成失敗時に手動閉じの error トーストが出て、モーダルは閉じず入力を保持する', async ({
    page,
  }) => {
    await gotoApp(page)

    await page.getByRole('button', { name: 'New card' }).click()
    const dialog = page.getByRole('dialog', { name: 'New card' })
    await expect(dialog).toBeVisible()

    const bodyText = 'E2E作成失敗テスト本文'
    const textarea = dialog.getByPlaceholder(
      'Enter body in Markdown (max 256 visible characters)...',
    )
    await textarea.fill(bodyText)

    // IndexedDB snapshots ストアへの書き込みのみ失敗させる
    await page.evaluate(() => {
      const originalPut = IDBObjectStore.prototype.put
      IDBObjectStore.prototype.put = function (
        this: IDBObjectStore,
        ...args: Parameters<IDBObjectStore['put']>
      ) {
        if (this.name === 'snapshots') {
          throw new DOMException(
            'Simulated write failure',
            'QuotaExceededError',
          )
        }
        return originalPut.apply(this, args)
      }
    })

    await dialog.getByRole('button', { name: 'Create card' }).click()

    const alertToast = page.getByRole('alert')
    await expect(alertToast).toHaveCount(1)
    await expect(dialog).toBeVisible()
    await expect(textarea).toHaveValue(bodyText)

    // 手動閉じ（×）まで自動で消えないこと
    await page.waitForTimeout(3800)
    await expect(alertToast).toHaveCount(1)
    await alertToast.getByRole('button', { name: 'Close notification' }).click()
    await expect(alertToast).toHaveCount(0)
  })

  test('画像添付エラー時は手動閉じの error トーストを表示し、previewError のインライン表示は維持される', async ({
    page,
  }) => {
    await gotoApp(page)

    // 1. 不正画像（SVG）添付失敗時の手動閉じ error トースト
    await page.getByRole('button', { name: 'New card' }).click()
    const createDialog = page.getByRole('dialog', { name: 'New card' })
    await expect(createDialog).toBeVisible()

    const fileInput = createDialog.locator('input[type="file"]')
    await fileInput.setInputFiles({
      name: 'bad.svg',
      mimeType: 'image/svg+xml',
      buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
    })

    const alertToast = page.getByRole('alert')
    await expect(alertToast).toHaveCount(1)
    await expect(createDialog).toBeVisible()

    // 手動閉じ（×）まで消えないこと
    await page.waitForTimeout(3800)
    await expect(alertToast).toHaveCount(1)
    await alertToast.getByRole('button', { name: 'Close notification' }).click()
    await expect(alertToast).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(createDialog).toBeHidden()

    // 2. 存在しない image_id を持つ Card の編集画面で previewError インライン表示が維持されること
    await page.evaluate(async () => {
      const now = new Date().toISOString()
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('fragmenta_snapshots_v1', 1)
        req.onupgradeneeded = () => {
          const d = req.result
          if (!d.objectStoreNames.contains('snapshots')) {
            d.createObjectStore('snapshots')
          }
        }
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(req.error)
      })
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction('snapshots', 'readwrite')
        tx.objectStore('snapshots').put(
          {
            notes: [
              {
                id: 'missing-image-note',
                user_id: 'local-user',
                next_note_ids: [],
                content: 'E2E画像読込失敗カード',
                color: 'default',
                is_pinned: false,
                tags: [],
                image_id: 'nonexistent-image-id',
                sort_order: 0,
                created_at: now,
                updated_at: now,
              },
            ],
            decks: [],
            revision: null,
            updatedAt: now,
          },
          'local:deleteme',
        )
        tx.oncomplete = () => {
          db.close()
          resolve()
        }
        tx.onerror = () => {
          db.close()
          reject(tx.error)
        }
      })
    })

    await page.reload()
    const card = noteCardByText(page, 'E2E画像読込失敗カード')
    await expect(card).toBeVisible()
    await card.getByText('E2E画像読込失敗カード').click()
    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()
    await focusDialog.getByRole('button', { name: 'Edit card' }).click()

    const editDialog = page.getByRole('dialog', { name: 'Edit card' })
    await expect(editDialog).toBeVisible()
    await expect(editDialog.getByText('Failed to load image')).toBeVisible()
    await expect(
      editDialog.getByRole('button', { name: 'Retry' }),
    ).toBeVisible()
  })

  test('通常クリックでフォーカス表示、長押し・Spaceで選択モード移行、余白クリックで解除でき、カーソル時は単体フルFABが表示される', async ({
    page,
  }) => {
    await gotoApp(page)

    const targetText = 'E2E選択モード検証ノート'
    await createNote(page, { content: targetText })
    const card = noteCardByText(page, targetText)

    // 1. 通常モードではシングルクリックでフォーカスビューが開く
    await card.click()
    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(focusDialog).toBeHidden()

    // 2. カード長押しで選択モード（1件でも一括操作バー表示）へ移行する
    const box = await card.boundingBox()
    expect(box).not.toBeNull()
    await page.mouse.move(box!.x + 12, box!.y + 12)
    await page.mouse.down()
    await page.waitForTimeout(550)
    await page.mouse.up()

    await expect(card).toHaveAccessibleName('Selected card')
    await expect(
      page.getByRole('button', { name: 'Tags', exact: true }),
    ).toBeVisible()

    // 3. メインカラム内の余白クリックで選択解除される
    await page
      .getByTestId('notes-scroll-container')
      .click({ position: { x: 8, y: 8 } })
    await expect(card).not.toHaveAccessibleName('Selected card')
    await expect(
      page.getByRole('button', { name: 'Tags', exact: true }),
    ).toBeHidden()

    // 4. カーソル移動時は単体フル操作 FAB が表示され、Space で選択トグルできる
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('button', { name: 'Open focus' })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Create chained card' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Copy card content' }),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Delete card' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Edit card' })).toBeVisible()

    await page.keyboard.press(' ')
    await expect(
      page.getByRole('button', { name: 'Tags', exact: true }),
    ).toBeVisible()
  })

  test('本文エディタで IME 変換中の複数ステップ入力が破棄されず確定できる（Blink のみ）', async ({
    page,
    browserName,
    context,
  }) => {
    test.skip(
      browserName !== 'chromium',
      'CDP Input.imeSetComposition は Blink 限定',
    )

    await gotoApp(page)
    await page.getByRole('button', { name: 'New card' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()

    const textarea = dialog.getByPlaceholder(
      'Enter body in Markdown (max 256 visible characters)...',
    )
    await textarea.click()

    const cdp = await context.newCDPSession(page)
    const steps = ['ｔ', 'て', 'てｓ', 'てす', 'てすｔ', 'てすと']
    for (const text of steps) {
      await cdp.send('Input.imeSetComposition', {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      })
      await expect(textarea).toHaveValue(text)
    }

    await cdp.send('Input.insertText', { text: 'てすと' })
    await expect(textarea).toHaveValue('てすと')

    const progressBar = dialog.getByRole('progressbar', {
      name: 'Visible character count',
    })
    await expect(progressBar).toHaveAttribute('aria-valuenow', '3')

    await dialog.getByRole('button', { name: 'Create card' }).click()
    await expect(dialog).toBeHidden()
    await expect(noteCardByText(page, 'てすと')).toBeVisible()
  })
})
