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

    // 4. Cmd/Ctrl+Enter で保存でき、フォーカスビューへ復帰すること
    await textarea.press('ControlOrMeta+Enter')
    await expect(editDialog).toBeHidden()
    const focusDialog = page.getByRole('dialog', { name: 'Focus' })
    await expect(focusDialog).toBeVisible()
    await expect(focusDialog).toContainText(updatedContent)
    await page.keyboard.press('Escape')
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
      .getByPlaceholder(
        'Enter body in Markdown (max 256 visible characters)...',
      )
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
  })

  test('Related Cards が上限50件・メイソンリーレイアウトで段階読み込みされ、対象カード切替時に状態が初期化される', async ({
    page,
  }) => {
    await page.goto('/')
    // 初期サンプル投入の完了を待ってから上書きし、動的 import との書き込み競合を防ぐ
    await expect(page.getByRole('article').first()).toBeVisible()
    await page.evaluate(async () => {
      const now = '2026-01-01T00:00:00.000Z'
      const notes = Array.from({ length: 55 }, (_, i) => ({
        id: `rel-note-${i}`,
        user_id: 'local-user',
        next_note_ids: [],
        content:
          i === 0
            ? 'E2E Related 親カード'
            : `E2E Related 関連カード ${String(i).padStart(2, '0')}`,
        color: 'default',
        is_pinned: false,
        tags: ['rel-bulk'],
        sort_order: i,
        created_at: now,
        updated_at: new Date(Date.parse(now) + (55 - i) * 1000).toISOString(),
      }))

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
            notes,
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
    const parentCard = noteCardByText(page, 'E2E Related 親カード')
    await expect(parentCard).toBeVisible()
    await parentCard.click()

    const focusDialog = page.getByRole('dialog').first()
    await expect(focusDialog).toBeVisible()

    const relatedBtn = focusDialog.getByRole('button', {
      name: /Related cards \(50\)/,
    })
    await expect(relatedBtn).toBeVisible()
    await relatedBtn.click()

    const relatedDialog = focusDialog.getByRole('dialog', {
      name: 'Related (50)',
    })
    await expect(relatedDialog).toBeVisible()

    const viewport = page.viewportSize()
    const expectedCols = viewport && viewport.width >= 640 ? 2 : 1
    await expect(
      relatedDialog.getByTestId('related-masonry-column'),
    ).toHaveCount(expectedCols)

    // 段階読み込みで全 50 件まで到達可能（IntersectionObserver 交差を待つ）
    const scrollEl = relatedDialog.getByTestId('related-cards-scroll')
    const itemButtons = scrollEl
      .getByTestId('related-masonry-column')
      .getByRole('button')
    // 初期描画は上限 50 件より少なく段階表示されること
    const initialCount = await itemButtons.count()
    expect(initialCount).toBeLessThan(50)
    expect(initialCount).toBeGreaterThanOrEqual(12)

    await expect
      .poll(
        async () => {
          const count = await itemButtons.count()
          if (count < 50) {
            await scrollEl.evaluate((el) => {
              el.scrollTop = el.scrollHeight
            })
          }
          return count
        },
        { timeout: 10000, intervals: [100, 150, 200] },
      )
      .toBe(50)

    // 別カードへ遷移して再度 Related を開くとスクロール位置が初期化されていること
    await scrollEl.evaluate((el) => {
      el.scrollTop = el.scrollHeight
    })
    await itemButtons.last().click()
    await expect(relatedDialog).toBeHidden()

    await focusDialog
      .getByRole('button', { name: /Related cards \(50\)/ })
      .click()
    await expect(relatedDialog).toBeVisible()
    const resetScrollTop = await scrollEl.evaluate((el) => el.scrollTop)
    expect(resetScrollTop).toBe(0)
  })

  test('一覧 Card は選択不可、フォーカスビュー中央 Card 本文のみ選択・コンテキストメニュー可、カード外ドラッグ終了で閉じない', async ({
    page,
  }) => {
    await gotoApp(page)

    // 日付要素（<time>）も確実に検証するため、現在ワークスペースの日付表示を有効化する
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()
    await wsDialog.getByRole('button', { name: 'Actions for Tutorial' }).click()
    await page.getByRole('menuitem', { name: 'Basic settings' }).click()
    const editWsDialog = page.getByRole('dialog', {
      name: 'Workspace settings',
    })
    await expect(editWsDialog).toBeVisible()
    const dateModeCombo = editWsDialog.getByRole('combobox', {
      name: 'Show card creation date',
    })
    await expect(
      editWsDialog.getByLabel('Show card creation date'),
    ).toHaveAttribute('role', 'combobox')
    await expect(dateModeCombo).toHaveAttribute('aria-expanded', 'false')
    // 1 回開いて Esc を押すとモーダル本体を閉じずにポップアップのみ閉じ、トリガーへフォーカス復帰する
    await dateModeCombo.click()
    await expect(dateModeCombo).toHaveAttribute('aria-expanded', 'true')
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect(editWsDialog).toBeVisible()
    await expect(dateModeCombo).toHaveAttribute('aria-expanded', 'false')
    await expect(dateModeCombo).toBeFocused()
    // 外側クリックでモーダル本体を閉じずにポップアップのみ閉じること
    await dateModeCombo.click()
    await expect(page.getByRole('listbox')).toBeVisible()
    await editWsDialog
      .getByRole('heading', { name: 'Workspace settings' })
      .click()
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect(editWsDialog).toBeVisible()
    await expect(dateModeCombo).toHaveAttribute('aria-expanded', 'false')
    // Tab キーでポップアップを閉じて次要素へ移動できること
    await dateModeCombo.focus()
    await page.keyboard.press('Space')
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.keyboard.press('Tab')
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect(editWsDialog).toBeVisible()
    // キーボード（ArrowDown / ArrowUp / End / Home / Enter）で候補移動し Show を確定できる
    await dateModeCombo.focus()
    await page.keyboard.press('ArrowDown')
    await expect(page.getByRole('listbox')).toBeVisible()
    await page.keyboard.press('End')
    await expect(dateModeCombo).toHaveAttribute(
      'aria-activedescendant',
      /-opt-2$/,
    )
    await page.keyboard.press('ArrowUp')
    await expect(dateModeCombo).toHaveAttribute(
      'aria-activedescendant',
      /-opt-1$/,
    )
    await page.keyboard.press('Home')
    await expect(dateModeCombo).toHaveAttribute(
      'aria-activedescendant',
      /-opt-0$/,
    )
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('listbox')).toBeHidden()
    await expect(dateModeCombo).toContainText('Show')
    await editWsDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editWsDialog).toBeHidden()
    if (await wsDialog.isVisible()) {
      await wsDialog.getByRole('button', { name: 'Close' }).click()
    }
    await expect(wsDialog).toBeHidden()

    const tagName = 'e2e-select-tag'
    const cardText = 'E2E テキスト選択テスト本文'
    await createNote(page, {
      content: cardText,
      tags: [tagName],
    })

    // 1. 一覧 Card の本文・タグ・日付が選択不可で、本文の contextmenu が抑止されること
    const listCard = noteCardByText(page, cardText)
    await expect(listCard).toBeVisible()
    const listBody = listCard.getByText(cardText)
    const listTag = listCard.getByRole('button', {
      name: tagName,
      exact: true,
    })
    const listTime = listCard.locator('time')

    await expect(listBody).toHaveCSS('user-select', 'none')
    await expect(listTag).toHaveCSS('user-select', 'none')
    await expect(listTime).toBeVisible()
    await expect(listTime).toHaveCSS('user-select', 'none')
    const listContextPrevented = await listBody.evaluate((el) => {
      const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
      })
      el.dispatchEvent(event)
      return event.defaultPrevented
    })
    expect(listContextPrevented).toBe(true)

    // 2. フォーカスビューを開く
    await listCard.getByText(cardText).click()
    const focusDialog = page.getByRole('dialog', { name: 'Focus' })
    await expect(focusDialog).toBeVisible()

    const centerCard = focusDialog.getByRole('article').filter({
      hasText: cardText,
    })
    const centerBody = centerCard.getByText(cardText)
    const centerTag = centerCard.getByRole('button', {
      name: tagName,
      exact: true,
    })
    const centerTime = centerCard.locator('time')

    // 本文のみ user-select: text、タグ・日付は user-select: none であること
    await expect(centerBody).toHaveCSS('user-select', 'text')
    await expect(centerTag).toHaveCSS('user-select', 'none')
    await expect(centerTime).toBeVisible()
    await expect(centerTime).toHaveCSS('user-select', 'none')

    // 本文の contextmenu は抑止されないこと
    const focusContextPrevented = await centerBody.evaluate((el) => {
      const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
      })
      el.dispatchEvent(event)
      return event.defaultPrevented
    })
    expect(focusContextPrevented).toBe(false)

    // 3. 中央 Card 本文内からカード外（背景）へドラッグして離してもモーダルが閉じないこと
    const bodyBox = await centerBody.boundingBox()
    expect(bodyBox).not.toBeNull()
    const startX = bodyBox!.x + 10
    const startY = bodyBox!.y + bodyBox!.height / 2
    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(20, 20, { steps: 5 })
    await page.mouse.up()
    await expect(focusDialog).toBeVisible()

    // 4. 背景余白のクリックでは閉じること
    await page.mouse.click(20, 20)
    await expect(focusDialog).toBeHidden()

    // 5. タグチップのクリック動作（フィルタ追加）が維持されていること
    await listCard.getByText(cardText).click()
    await expect(focusDialog).toBeVisible()
    await focusDialog
      .getByRole('button', { name: tagName, exact: true })
      .click()
    await expect(focusDialog).toBeHidden()
    await expect(
      page.getByRole('button', { name: `Clear tag filter: ${tagName}` }),
    ).toBeVisible()
  })
})
