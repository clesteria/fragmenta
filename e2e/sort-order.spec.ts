import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('手動並び替え（sort_order / pinned_sort_order）', () => {
  test('通常付箋・ピン留め付箋の手動並び替えが適用され、リロード後も表示順とピン留め優先が維持される', async ({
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

    // 1. ピン留めグループの並び順編集モーダルを開き、ピンA を上へ移動して保存
    const pinnedSection = page.getByRole('region', {
      name: 'Pinned cards',
    })
    await pinnedSection.getByRole('button', { name: 'Edit sort order' }).click()

    const pinnedSortDialog = page.getByRole('dialog', {
      name: 'Edit pinned card order',
    })
    await expect(pinnedSortDialog).toBeVisible()
    await pinnedSortDialog
      .getByRole('button', { name: `Move ${pinnedA} up` })
      .click()
    await pinnedSortDialog
      .getByRole('button', { name: 'Save sort order' })
      .click()
    await expect(pinnedSortDialog).toBeHidden()

    // 2. 通常グループの並び順編集モーダルを開き、通常A を上へ移動して保存
    const sortButtons = page.getByRole('button', { name: 'Edit sort order' })
    await expect(sortButtons).toHaveCount(2)
    await sortButtons.nth(1).click()

    const normalSortDialog = page.getByRole('dialog', {
      name: 'Edit normal card order',
    })
    await expect(normalSortDialog).toBeVisible()
    await normalSortDialog
      .getByRole('button', { name: `Move ${normalA} up` })
      .click()
    await normalSortDialog
      .getByRole('button', { name: 'Save sort order' })
      .click()
    await expect(normalSortDialog).toBeHidden()

    // 3. リスト（1列）レイアウトにしてメイン画面の表示順を検証（ピン留めが先、かつ A が B より前）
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

    // 4. リロード後もソート順とピン留め優先が永続化されていること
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
