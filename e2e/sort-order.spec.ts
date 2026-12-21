import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('手動並び替え（単一 sort_order・Pinned 先頭優先）', () => {
  test('単一一覧の並び順編集モーダルで並び替えができ、リロード後も表示順とピン留め優先が維持される', async ({
    page,
  }) => {
    await gotoApp(page)

    const normalA = 'E2E 手動並び替え通常A'
    const normalB = 'E2E 手動並び替え通常B'
    const pinnedA = 'E2E 手動並び替えピンA'
    const pinnedB = 'E2E 手動並び替えピンB'

    await createNote(page, { content: normalA })
    await createNote(page, { content: normalB })
    await createNote(page, { content: pinnedA, pinned: true })
    await createNote(page, { content: pinnedB, pinned: true })

    await expect(noteCardByText(page, normalA)).toBeVisible()
    await expect(noteCardByText(page, normalB)).toBeVisible()
    await expect(noteCardByText(page, pinnedA)).toBeVisible()
    await expect(noteCardByText(page, pinnedB)).toBeVisible()

    // 1. ソートメニューを開き、Custom 行右端の歯車ボタンから並び順編集モーダルを開いて並び替え
    await page.getByRole('button', { name: /Cards sort order/ }).click()
    const sortMenu = page.getByRole('menu', { name: 'Cards sort order' })
    await expect(sortMenu).toBeVisible()
    await sortMenu.getByRole('menuitem', { name: 'Edit sort order' }).click()

    const sortDialog = page.getByRole('dialog', {
      name: 'Edit card order',
    })
    await expect(sortDialog).toBeVisible()
    await sortDialog.getByRole('button', { name: `Move ${pinnedA} up` }).click()
    await sortDialog.getByRole('button', { name: `Move ${normalA} up` }).click()
    await sortDialog.getByRole('button', { name: 'Save sort order' }).click()
    await expect(sortDialog).toBeHidden()

    // 2. リスト（1列）レイアウトにしてメイン画面の表示順を検証（ピン留めが先、かつ A が B より前）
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

    const textsBeforeReload = await readTexts()
    const idxPinnedA = textsBeforeReload.findIndex((t) => t.includes(pinnedA))
    const idxPinnedB = textsBeforeReload.findIndex((t) => t.includes(pinnedB))
    const idxNormalA = textsBeforeReload.findIndex((t) => t.includes(normalA))
    const idxNormalB = textsBeforeReload.findIndex((t) => t.includes(normalB))

    expect(idxPinnedA).toBeGreaterThanOrEqual(0)
    expect(idxPinnedB).toBeGreaterThan(idxPinnedA)
    expect(idxNormalA).toBeGreaterThan(idxPinnedB)
    expect(idxNormalB).toBeGreaterThan(idxNormalA)

    // 3. リロード後もソート順とピン留め優先が永続化されていること
    await page.reload()
    await expect(noteCardByText(page, normalA)).toBeVisible()

    const textsAfterReload = await readTexts()
    const rIdxPinnedA = textsAfterReload.findIndex((t) => t.includes(pinnedA))
    const rIdxPinnedB = textsAfterReload.findIndex((t) => t.includes(pinnedB))
    const rIdxNormalA = textsAfterReload.findIndex((t) => t.includes(normalA))
    const rIdxNormalB = textsAfterReload.findIndex((t) => t.includes(normalB))

    expect(rIdxPinnedA).toBeGreaterThanOrEqual(0)
    expect(rIdxPinnedB).toBeGreaterThan(rIdxPinnedA)
    expect(rIdxNormalA).toBeGreaterThan(rIdxPinnedB)
    expect(rIdxNormalB).toBeGreaterThan(rIdxNormalA)
  })
})
