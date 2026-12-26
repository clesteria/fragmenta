import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('フィルタ・検索・デッキ連動', () => {
  test('検索語・タグ・カラーで絞り込みでき、パンくずバーと件数が整合する', async ({
    page,
  }) => {
    await gotoApp(page)

    // 初期データ 3 件に加えて、タグ・カラー・キーワード検証用カードを作成する
    await createNote(page, {
      content: 'パンくずバーでの解除と Deck 保存',
      tags: ['検索・絞り込み'],
      colorLabel: 'Amber',
    })
    await createNote(page, {
      content: '絞り込み対象の青カード',
      tags: ['検索・絞り込み'],
      colorLabel: 'Blue',
    })
    await createNote(page, {
      content: '絞り込み対象外の緑カード',
      tags: ['その他'],
      colorLabel: 'Green',
    })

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
    await expect(
      noteCardByText(page, 'パンくずバーでの解除と Deck 保存'),
    ).toBeVisible()

    // 4. パンくずの Clear all だけで検索語とフィルタ条件が一括クリアされること
    await page.getByRole('button', { name: 'Clear all filters' }).click()
    await expect(breadcrumbBar).toBeHidden()
    await expect(page.getByRole('article')).toHaveCount(initialCount)
    await page.getByRole('button', { name: 'Open keyword search' }).click()
    await expect(searchInput).toHaveValue('')

    // 5. PC 版で検索キーワードのみ入力中はパンくず・Clear all・Deck 保存ボタンが非表示であること
    await searchInput.fill('パンくず')
    await expect(breadcrumbBar).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Clear all filters' }),
    ).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Save current filters as deck' }),
    ).toBeHidden()

    await page.getByRole('button', { name: 'Clear search and close' }).click()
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

    const breadcrumbBar = page.getByLabel('Active filters')
    await expect(breadcrumbBar).toContainText('基本概念')

    // パンくず右側の空白部分を右クリックしてもメニューは開かないこと
    const barBox = await breadcrumbBar.boundingBox()
    expect(barBox).not.toBeNull()
    await page.mouse.click(
      barBox!.x + barBox!.width - 10,
      barBox!.y + barBox!.height / 2,
      { button: 'right' },
    )
    await expect(
      page.getByRole('menu', { name: 'Active filter actions' }),
    ).toBeHidden()

    // チップ実幅領域を右クリックするとメニューから現在条件を引き継いだ Deck 作成モーダルが開けること
    await breadcrumbBar
      .getByRole('button', { name: 'Clear tag filter: 基本概念' })
      .click({ button: 'right' })
    await page
      .getByRole('menu', { name: 'Active filter actions' })
      .getByRole('menuitem', { name: 'Save current filters as deck' })
      .click()
    const deckDialog = page.getByRole('dialog', { name: 'Create deck' })
    await expect(deckDialog).toBeVisible()
    await deckDialog
      .getByPlaceholder('e.g. Unsorted TODO')
      .fill('基本概念デッキ')
    await deckDialog.getByRole('button', { name: 'Create deck' }).click()
    await expect(deckDialog).toBeHidden()

    // 絞り込みをすべて解除
    await page.getByRole('button', { name: 'Clear all filters' }).click()
    const allCount = await page.getByRole('article').count()
    expect(allCount).toBeGreaterThan(filteredCount)

    // 保存したデッキを選択すると、同じ条件・件数に戻りパンくずにデッキ名が出る
    await page.getByRole('button', { name: /基本概念デッキ/ }).click()
    await expect(breadcrumbBar).toContainText('基本概念デッキ')
    await expect(page.getByRole('article')).toHaveCount(filteredCount)
  })

  test('メイソンリー表示で検索0件通過後に条件解除しても複数カラムへ正常復帰しリサイズに追従する', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await gotoApp(page)

    // 複数カラム表示検証用に十分な件数を揃える
    await createNote(page, { content: 'メイソンリー追加カード1' })
    await createNote(page, { content: 'メイソンリー追加カード2' })
    await createNote(page, { content: 'メイソンリー追加カード3' })

    const initialCount = await page.getByRole('article').count()
    expect(initialCount).toBeGreaterThan(5)

    const normalGridColumns = page.getByTestId('masonry-column')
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

  test('Pinned 組み込みフィルタで含む・除外・Deck保存復元・0件時disabledが動作する', async ({
    page,
  }) => {
    await gotoApp(page)

    // 初期データ 3 件はすべて Pinned のため、非 Pinned のカードを 1 件作成して除外・差分件数を検証可能にする
    await createNote(page, { content: '非ピン留め検証カード' })

    const initialCount = await page.getByRole('article').count()
    const pinnedButton = page
      .locator('aside')
      .getByRole('button', { name: /^Pinned\s+\d+$/ })
    await expect(pinnedButton).toBeVisible()

    // 並び順が Untagged -> Pinned -> Chained -> Image であること
    const builtinLabels = await page
      .locator('aside')
      .getByRole('button', { name: /^(Untagged|Pinned|Chained|Image)\s+\d+$/ })
      .allTextContents()
    expect(builtinLabels.map((t) => t.replace(/\s*\d+$/, '').trim())).toEqual([
      'Untagged',
      'Pinned',
      'Chained',
      'Image',
    ])

    // 1. 含む（左クリック）
    await pinnedButton.click()
    const breadcrumbBar = page.getByLabel('Active filters')
    await expect(breadcrumbBar).toContainText('Pinned')
    const pinnedArticles = page.getByRole('article')
    const pinnedCount = await pinnedArticles.count()
    expect(pinnedCount).toBeGreaterThan(0)
    expect(pinnedCount).toBeLessThan(initialCount)

    // リージョン非依存で除外を検証するため、Pinned 表示中の各カード本文先頭を記録
    const pinnedCardSnippets: string[] = []
    for (let i = 0; i < pinnedCount; i++) {
      const text = (
        await pinnedArticles.nth(i).locator('p').first().innerText()
      ).trim()
      expect(text.length).toBeGreaterThan(0)
      pinnedCardSnippets.push(text)
    }

    // 2. Deck 保存・再適用（リロード後も復元）
    await breadcrumbBar
      .getByRole('button', { name: 'Clear pinned filter' })
      .click({ button: 'right' })
    await page
      .getByRole('menu', { name: 'Active filter actions' })
      .getByRole('menuitem', { name: 'Save current filters as deck' })
      .click()
    const deckDialog = page.getByRole('dialog', { name: 'Create deck' })
    await expect(deckDialog).toBeVisible()
    await deckDialog
      .getByPlaceholder('e.g. Unsorted TODO')
      .fill('ピン留めデッキ')
    await deckDialog.getByRole('button', { name: 'Create deck' }).click()
    await expect(deckDialog).toBeHidden()

    await page.getByRole('button', { name: 'Clear all filters' }).click()
    await expect(page.getByRole('article')).toHaveCount(initialCount)

    await page.reload()
    await page.getByRole('button', { name: /ピン留めデッキ/ }).click()
    await expect(breadcrumbBar).toContainText('ピン留めデッキ')
    await expect(page.getByRole('article')).toHaveCount(pinnedCount)

    // 3. 除外（右クリックメニュー）
    await page.getByRole('button', { name: 'Clear all filters' }).click()
    await pinnedButton.click({ button: 'right' })
    await page
      .getByRole('menu', { name: 'Pinned filter actions' })
      .getByRole('menuitem', { name: 'Exclude' })
      .click()
    await expect(breadcrumbBar).toContainText('Exclude: Pinned')
    // リージョンに依存せず、Pinned だったカードがすべて消えていることを確認
    for (const snippet of pinnedCardSnippets) {
      await expect(noteCardByText(page, snippet)).toHaveCount(0)
    }
    const nonPinnedCount = await page.getByRole('article').count()
    expect(nonPinnedCount).toBeGreaterThan(0)

    // 4. Pinned が 0 件のときは disabled になること（Pinned で絞り込み → 全選択 → 一括解除）
    await page.getByRole('button', { name: 'Clear all filters' }).click()
    await pinnedButton.click()
    await expect(page.getByRole('article')).toHaveCount(pinnedCount)
    await page.keyboard.press('ControlOrMeta+a')
    await page.getByRole('button', { name: 'Unpin selected cards' }).click()
    await page.getByRole('button', { name: 'Clear all filters' }).click()
    await expect(pinnedButton).toBeDisabled()
    await expect(pinnedButton).toContainText('0')
  })

  test('選択中の Deck はサイドバーから非表示になり、Move up / Move down も非表示になる', async ({
    page,
  }) => {
    await gotoApp(page)

    const sidebar = page.locator('aside')
    const breadcrumbBar = page.getByLabel('Active filters')

    // Deck を 2 件作成
    for (const name of ['Alpha Deck', 'Beta Deck']) {
      await sidebar.getByRole('button', { name: 'Create new deck' }).click()
      const dialog = page.getByRole('dialog', { name: 'Create deck' })
      await expect(dialog).toBeVisible()
      await dialog.getByPlaceholder('e.g. Unsorted TODO').fill(name)
      await dialog.getByRole('button', { name: 'Create deck' }).click()
      await expect(dialog).toBeHidden()
    }

    const alphaDeckBtn = sidebar.getByRole('button', {
      name: 'Alpha Deck',
      exact: true,
    })
    const betaDeckBtn = sidebar.getByRole('button', {
      name: 'Beta Deck',
      exact: true,
    })
    await expect(alphaDeckBtn).toBeVisible()
    await expect(betaDeckBtn).toBeVisible()

    // 未選択時は右クリックメニューに Move up / Move down が表示される
    await alphaDeckBtn.click({ button: 'right' })
    const alphaMenu = page.getByRole('menu', {
      name: 'Deck actions for Alpha Deck',
    })
    await expect(
      alphaMenu.getByRole('menuitem', { name: 'Move up' }),
    ).toBeVisible()
    await expect(
      alphaMenu.getByRole('menuitem', { name: 'Move down' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(alphaMenu).toBeHidden()

    // Include で選択するとサイドバーから非表示になり、Decks 見出しは残る
    await alphaDeckBtn.click()
    await expect(alphaDeckBtn).toBeHidden()
    await expect(breadcrumbBar).toContainText('Alpha Deck')
    await expect(sidebar.getByText('Decks', { exact: true })).toBeVisible()

    // 1 件でも選択中は他 Deck の右クリックメニューから Move up / Move down が非表示になる
    await betaDeckBtn.click({ button: 'right' })
    const betaMenu = page.getByRole('menu', {
      name: 'Deck actions for Beta Deck',
    })
    await expect(
      betaMenu.getByRole('menuitem', { name: 'Move up' }),
    ).toHaveCount(0)
    await expect(
      betaMenu.getByRole('menuitem', { name: 'Move down' }),
    ).toHaveCount(0)

    // 残りも Exclude で選択して全件選択状態にしても Decks 見出しが残る
    await betaMenu.getByRole('menuitem', { name: 'Exclude' }).click()
    await expect(betaDeckBtn).toBeHidden()
    await expect(breadcrumbBar).toContainText('Exclude: Beta Deck')
    await expect(sidebar.getByText('Decks', { exact: true })).toBeVisible()

    // パンくずチップから Alpha Deck を解除しても、Exclude: Beta Deck で 0 件絞り込み中のため非表示のまま
    await breadcrumbBar
      .getByRole('button', { name: 'Clear deck filter: Alpha Deck' })
      .click()
    await expect(alphaDeckBtn).toBeHidden()
    await expect(sidebar.getByText('Decks', { exact: true })).toBeVisible()

    // Exclude: Beta Deck も解除すると全件表示に戻り、両方再表示される
    await breadcrumbBar
      .getByRole('button', { name: 'Clear excluded deck filter: Beta Deck' })
      .click()
    await expect(alphaDeckBtn).toBeVisible()
    await expect(betaDeckBtn).toBeVisible()
  })

  test('非絞り込み時は 0 件 Deck も表示・編集・削除でき、絞り込み中は一致 0 件 Deck と並べ替え操作が非表示になる', async ({
    page,
  }) => {
    await gotoApp(page)

    const sidebar = page.locator('aside')

    // どのカードにも一致しない 0 件 Deck を作成
    await sidebar.getByRole('button', { name: 'Create new deck' }).click()
    const createDialog = page.getByRole('dialog', { name: 'Create deck' })
    await createDialog.getByPlaceholder('e.g. Unsorted TODO').fill('Empty Deck')
    await createDialog
      .getByPlaceholder('Words in body (prefix - to exclude)')
      .fill('__no_matching_card_token__')
    await createDialog.getByRole('button', { name: 'Create deck' }).click()
    await expect(createDialog).toBeHidden()

    // 全件一致の Deck も作成
    await sidebar.getByRole('button', { name: 'Create new deck' }).click()
    await expect(createDialog).toBeVisible()
    await createDialog.getByPlaceholder('e.g. Unsorted TODO').fill('All Deck')
    await createDialog.getByRole('button', { name: 'Create deck' }).click()
    await expect(createDialog).toBeHidden()

    const emptyDeckBtn = sidebar.getByRole('button', {
      name: 'Empty Deck',
      exact: true,
    })
    const allDeckBtn = sidebar.getByRole('button', {
      name: 'All Deck',
      exact: true,
    })

    // 非絞り込み時は 0 件 Deck も表示される
    await expect(emptyDeckBtn).toBeVisible()
    await expect(allDeckBtn).toBeVisible()

    // 検索語で絞り込み中は一致 0 件の Empty Deck が非表示になる
    await page.getByRole('button', { name: 'Open keyword search' }).click()
    const searchInput = page.getByRole('textbox', { name: 'Keyword search' })
    await searchInput.fill('a')
    await expect(emptyDeckBtn).toBeHidden()
    await expect(allDeckBtn).toBeVisible()

    // Deck 以外のフィルタで絞り込み中も Move up / Move down が非表示になる
    await allDeckBtn.click({ button: 'right' })
    const allMenu = page.getByRole('menu', {
      name: 'Deck actions for All Deck',
    })
    await expect(
      allMenu.getByRole('menuitem', { name: 'Move up' }),
    ).toHaveCount(0)
    await expect(
      allMenu.getByRole('menuitem', { name: 'Move down' }),
    ).toHaveCount(0)
    await page.keyboard.press('Escape')

    // 0 件になる検索語では全 Deck が非表示になるが、Decks 見出しは残る
    await page.getByRole('button', { name: 'Open keyword search' }).click()
    await searchInput.fill('__definitely_no_cards__')
    await expect(allDeckBtn).toBeHidden()
    await expect(emptyDeckBtn).toBeHidden()
    await expect(sidebar.getByText('Decks', { exact: true })).toBeVisible()

    // 絞り込み解除すると 0 件 Deck も再表示され、編集・削除が可能
    await searchInput.fill('')
    await expect(emptyDeckBtn).toBeVisible()
    await expect(allDeckBtn).toBeVisible()

    await emptyDeckBtn.click({ button: 'right' })
    await page
      .getByRole('menu', { name: 'Deck actions for Empty Deck' })
      .getByRole('menuitem', { name: 'Edit' })
      .click()
    const editDialog = page.getByRole('dialog', { name: 'Edit deck' })
    await expect(editDialog).toBeVisible()
    await editDialog
      .getByPlaceholder('e.g. Unsorted TODO')
      .fill('Empty Deck Renamed')
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog).toBeHidden()

    const renamedBtn = sidebar.getByRole('button', {
      name: 'Empty Deck Renamed',
      exact: true,
    })
    await expect(renamedBtn).toBeVisible()
    await renamedBtn.click({ button: 'right' })
    await page
      .getByRole('menu', { name: 'Deck actions for Empty Deck Renamed' })
      .getByRole('menuitem', { name: 'Delete' })
      .click()
    const confirmDialog = page.getByRole('dialog')
    await confirmDialog.getByRole('button', { name: 'Delete' }).click()
    await expect(renamedBtn).toBeHidden()
  })
})
