import { expect, test } from '@playwright/test'
import { gotoApp, noteCardByText } from './helpers'

test.describe('フィルタ・検索・デッキ連動', () => {
  test('検索語・タグ・カラーで絞り込みでき、パンくずバーと件数が整合する', async ({
    page,
  }) => {
    await gotoApp(page)

    const initialCount = await page.getByRole('article').count()
    expect(initialCount).toBeGreaterThan(5)

    // 1. タグ絞り込み
    await page
      .getByRole('button', { name: /絞り込み/ })
      .first()
      .click()
    const breadcrumbBar = page.getByLabel('Active filters')
    await expect(breadcrumbBar).toBeVisible()
    await expect(breadcrumbBar).toContainText('絞り込み')

    const tagFilteredCount = await page.getByRole('article').count()
    expect(tagFilteredCount).toBeLessThan(initialCount)
    expect(tagFilteredCount).toBeGreaterThan(0)

    // 2. カラー絞り込みの併用（アンバー）
    await page
      .getByRole('button', { name: 'Filter or exclude by Amber color' })
      .click()
    await expect(breadcrumbBar).toContainText('Amber')

    const colorFilteredCount = await page.getByRole('article').count()
    expect(colorFilteredCount).toBeLessThanOrEqual(tagFilteredCount)
    expect(colorFilteredCount).toBeGreaterThan(0)

    // 3. キーワード検索の併用
    await page.getByRole('button', { name: 'Open keyword search' }).click()
    const searchInput = page.getByRole('textbox', { name: 'Keyword search' })
    await searchInput.fill('パンくず')

    await expect(page.getByRole('article')).toHaveCount(1)
    await expect(noteCardByText(page, 'パンくずバーでの条件解除')).toBeVisible()

    // 4. 検索クリアとパンくず全解除で元の件数に戻ること
    await page.getByRole('button', { name: 'Clear search and close' }).click()
    await page.getByRole('button', { name: 'Clear all filters' }).click()
    await expect(breadcrumbBar).toBeHidden()
    await expect(page.getByRole('article')).toHaveCount(initialCount)
  })

  test('現在の絞り込み条件をデッキに保存して再適用できる', async ({ page }) => {
    await gotoApp(page)

    // タグで絞り込んでデッキとして保存
    await page
      .getByRole('button', { name: /基本概念/ })
      .first()
      .click()
    const filteredCount = await page.getByRole('article').count()
    expect(filteredCount).toBeGreaterThan(0)

    await page
      .getByRole('button', { name: 'Save current filters as deck' })
      .click()
    await page.getByPlaceholder('Enter deck name').fill('基本概念デッキ')
    await page.getByRole('button', { name: 'Save deck' }).click()

    // 絞り込みをすべて解除
    await page.getByRole('button', { name: 'Clear all filters' }).click()
    const allCount = await page.getByRole('article').count()
    expect(allCount).toBeGreaterThan(filteredCount)

    // 保存したデッキを選択すると、同じ条件・件数に戻りパンくずにデッキ名が出る
    await page.getByRole('button', { name: /基本概念デッキ/ }).click()
    const breadcrumbBar = page.getByLabel('Active filters')
    await expect(breadcrumbBar).toContainText('基本概念デッキ')
    await expect(page.getByRole('article')).toHaveCount(filteredCount)
  })

  test('メイソンリー表示で検索0件通過後に条件解除しても複数カラムへ正常復帰しリサイズに追従する', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await gotoApp(page)

    const initialCount = await page.getByRole('article').count()
    expect(initialCount).toBeGreaterThan(5)

    const normalGridColumns = page
      .getByRole('region', { name: 'Normal cards' })
      .getByTestId('masonry-column')
    const initialCols = await normalGridColumns.count()
    expect(initialCols).toBeGreaterThan(1)

    // 検索キーワードで一致件数 0 件を通過する
    await page.getByRole('button', { name: 'Open keyword search' }).click()
    const searchInput = page.getByRole('textbox', { name: 'Keyword search' })
    await searchInput.fill('__no_matching_note_keyword__')
    await expect(
      page.getByText('No cards match the current filter.'),
    ).toBeVisible()

    // 条件をクリアして元の一覧へ戻すと、1列固着せず元の複数カラム数へ復帰する
    await page.getByRole('button', { name: 'Clear search and close' }).click()
    await expect(page.getByRole('article')).toHaveCount(initialCount)
    await expect(normalGridColumns).toHaveCount(initialCols)

    // 0件通過後も ResizeObserver が生きており、画面幅変更に追従すること
    await page.setViewportSize({ width: 700, height: 800 })
    await expect.poll(() => normalGridColumns.count()).toBeLessThan(initialCols)
  })

  test('デッキ作成モーダルの 3 状態フィルタチップがクリックごとに aria-label を切り替える', async ({
    page,
  }) => {
    await gotoApp(page)

    await page.getByRole('button', { name: 'Create new deck' }).click()
    const dialog = page.getByRole('dialog', { name: 'Create deck' })
    await expect(dialog).toBeVisible()

    const untaggedChip = dialog.getByRole('button', {
      name: 'Untagged',
      exact: true,
    })
    await expect(untaggedChip).toBeVisible()

    await untaggedChip.click()
    const includeChip = dialog.getByRole('button', {
      name: 'Include: Untagged',
      exact: true,
    })
    await expect(includeChip).toBeVisible()

    await includeChip.click()
    const excludeChip = dialog.getByRole('button', {
      name: 'Exclude: Untagged',
      exact: true,
    })
    await expect(excludeChip).toBeVisible()

    await excludeChip.click()
    await expect(
      dialog.getByRole('button', { name: 'Untagged', exact: true }),
    ).toBeVisible()
  })
})
