import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('カスタムソート（一覧 D&D・Move アクション）', () => {
  test('custom ソート時に Move（Top / Bottom）と D&D で並び替えでき、リロード後も維持される', async ({
    page,
  }) => {
    await gotoApp(page)

    const noteA = 'E2E 並び替えA'
    const noteB = 'E2E 並び替えB'
    const notePinned = 'E2E 並び替えピン'

    await createNote(page, { content: noteA })
    await createNote(page, { content: noteB })
    await createNote(page, { content: notePinned, pinned: true })

    await expect(noteCardByText(page, noteA)).toBeVisible()
    await expect(noteCardByText(page, noteB)).toBeVisible()
    await expect(noteCardByText(page, notePinned)).toBeVisible()

    // リスト（1列）レイアウトにして順序検証しやすくする
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await page.getByRole('button', { name: 'List layout', exact: true }).click()
    await page.keyboard.press('Escape')

    const readTexts = async () =>
      page
        .getByRole('article')
        .evaluateAll((els) =>
          els.map(
            (el) =>
              (el as unknown as { textContent: string | null }).textContent ??
              '',
          ),
        )

    // 1. Custom order 以外は Move ボタンが表示されないこと
    const cardA = noteCardByText(page, noteA)
    await cardA.click({ modifiers: ['ControlOrMeta'] })
    await expect(
      page.getByRole('button', { name: 'Move', exact: true }),
    ).toBeHidden()
    await page.keyboard.press('Escape')

    // 2. ソートメニューに想定の並び替え項目のみ並び、Custom を選択できること
    await page.getByRole('button', { name: /Cards sort order/ }).click()
    const sortMenu = page.getByRole('menu', { name: 'Cards sort order' })
    await expect(sortMenu).toBeVisible()
    await expect(sortMenu.getByRole('menuitemradio')).toHaveCount(5)
    await expect(sortMenu.getByRole('menuitem')).toHaveCount(0)
    await sortMenu
      .getByRole('menuitemradio', { name: 'Custom', exact: true })
      .click()

    // 3. noteA を選択し、Move -> Bottom で末尾へ移動（Pinned の先頭固定なし）
    await cardA.click({ modifiers: ['ControlOrMeta'] })
    const moveButton = page.getByRole('button', { name: 'Move', exact: true })
    await expect(moveButton).toBeVisible()
    await moveButton.click()
    await page
      .getByRole('button', { name: 'Move to bottom', exact: true })
      .click()

    await expect
      .poll(async () => {
        const texts = await readTexts()
        return texts[texts.length - 1] ?? ''
      })
      .toContain(noteA)

    // 4. Move -> Top で先頭へ移動
    await moveButton.click()
    await page.getByRole('button', { name: 'Move to top', exact: true }).click()

    await expect
      .poll(async () => {
        const texts = await readTexts()
        return texts[0] ?? ''
      })
      .toContain(noteA)

    // 5. noteA を noteB の直前へ D&D で割り込ませる
    const draggableA = page.locator('[draggable="true"]').filter({
      hasText: noteA,
    })
    const targetB = noteCardByText(page, noteB)
    await draggableA.dragTo(targetB)

    await expect
      .poll(async () => {
        const afterDrop = await readTexts()
        const idxA = afterDrop.findIndex((t) => t.includes(noteA))
        const idxB = afterDrop.findIndex((t) => t.includes(noteB))
        return idxA === idxB - 1
      })
      .toBe(true)

    // 6. 検索フィルタにより表示枚数が減っている間は Move が非表示になること
    await page.getByRole('button', { name: 'Open keyword search' }).click()
    const searchInput = page.getByRole('textbox', { name: 'Keyword search' })
    await searchInput.fill(noteA)
    await expect(moveButton).toBeHidden()
    await page.getByRole('button', { name: 'Clear search and close' }).click()
    await expect(moveButton).toBeVisible()

    // 7. リロード後もカスタム順が永続化されていること
    await page.reload()
    await expect(noteCardByText(page, noteA)).toBeVisible()
    const afterReload = await readTexts()
    const rIdxA = afterReload.findIndex((t) => t.includes(noteA))
    const rIdxB = afterReload.findIndex((t) => t.includes(noteB))
    expect(rIdxA).toBe(rIdxB - 1)
  })
})
