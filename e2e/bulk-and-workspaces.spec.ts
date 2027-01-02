import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('一括操作・ワークスペース', () => {
  test('一括選択バーでタグ追加・ピン留め・一括削除ができる', async ({
    page,
  }) => {
    await gotoApp(page)

    const noteA = 'E2E一括操作ノートA'
    const noteB = 'E2E一括操作ノートB'

    await createNote(page, { content: noteA })
    await createNote(page, { content: noteB })

    const cardA = noteCardByText(page, noteA)
    const cardB = noteCardByText(page, noteB)

    // 1. Cmd / Ctrl + クリックで選択モードへ入り、2件目を追加選択して一括操作バーを出す
    await cardA.click({ modifiers: ['ControlOrMeta'] })
    await cardB.click()

    await expect(cardA).toHaveAccessibleName('Selected card')
    await expect(cardB).toHaveAccessibleName('Selected card')

    // 2. 一括タグ追加（Tags 親 FAB から横展開で Add tag を開き、モーダルで追加）
    const tagsButton = page.getByRole('button', { name: 'Tags', exact: true })
    await tagsButton.click()
    await expect(tagsButton).toHaveAttribute('aria-expanded', 'true')
    await page.getByRole('button', { name: 'Add tag', exact: true }).click()
    const addTagDialog = page.getByRole('dialog', { name: 'Add tag' })
    await expect(addTagDialog).toBeVisible()
    await addTagDialog.getByPlaceholder('Enter tag name...').fill('一括タグ')
    await addTagDialog.getByRole('button', { name: 'Add', exact: true }).click()
    await expect(addTagDialog).toBeHidden()

    await expect(cardA).toContainText('一括タグ')
    await expect(cardB).toContainText('一括タグ')

    // 2b. 一括タグ解除（ショートカット Shift+G でモーダルを直接開く）
    await page.keyboard.press('Shift+G')
    const removeTagDialog = page.getByRole('dialog', { name: 'Remove tag' })
    await expect(removeTagDialog).toBeVisible()
    await removeTagDialog
      .getByRole('button', { name: '一括タグ', exact: true })
      .click()
    await expect(removeTagDialog).toBeHidden()

    await expect(cardA).not.toContainText('一括タグ')
    await expect(cardB).not.toContainText('一括タグ')

    // 2c. 一括タグ追加（ショートカット g でモーダルを直接開く）
    await page.keyboard.press('g')
    const addTagDialogByKey = page.getByRole('dialog', { name: 'Add tag' })
    await expect(addTagDialogByKey).toBeVisible()
    await addTagDialogByKey
      .getByPlaceholder('Enter tag name...')
      .fill('一括タグ')
    await addTagDialogByKey
      .getByRole('button', { name: 'Add', exact: true })
      .click()
    await expect(addTagDialogByKey).toBeHidden()

    await expect(cardA).toContainText('一括タグ')
    await expect(cardB).toContainText('一括タグ')

    // 3. 一括ピン留め
    await page
      .getByRole('button', { name: 'Pin selected cards', exact: true })
      .click()
    await expect(cardA.getByLabel('Pinned')).toBeVisible()
    await expect(cardB.getByLabel('Pinned')).toBeVisible()

    // 4. 一括削除と確定
    await page.getByRole('button', { name: 'Delete selected cards' }).click()
    const confirmDialog = page.getByRole('dialog')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog.getByRole('button', { name: 'Delete' }).click()
    await expect(confirmDialog).toBeHidden()

    await expect(noteCardByText(page, noteA)).toHaveCount(0)
    await expect(noteCardByText(page, noteB)).toHaveCount(0)
  })

  test('ワークスペースを切り替えられる', async ({ page }) => {
    await gotoApp(page)

    // 初期ワークスペース（Tutorial）の付箋が表示されていること
    await expect(noteCardByText(page, 'fragmenta の基本概念')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toContainText('Tutorial')

    // 2 つ目のワークスペースを新規作成して切り替える
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()
    await wsDialog.getByRole('button', { name: 'Create workspace' }).click()
    const createDialog = page.getByRole('dialog', { name: 'Create workspace' })
    await expect(createDialog).toBeVisible()
    await createDialog
      .getByPlaceholder('e.g. Design notes')
      .fill('Sub Workspace')
    await createDialog.getByRole('button', { name: 'Create workspace' }).click()
    await expect(createDialog).toBeHidden()
    if (await wsDialog.isVisible()) {
      await wsDialog.getByRole('button', { name: 'Close' }).click()
    }
    await expect(wsDialog).toBeHidden()

    // 新規作成後のワークスペース固有の付箋を作成
    const subNote = 'E2E サブワークスペース固有カード'
    await createNote(page, { content: subNote })
    await expect(noteCardByText(page, subNote)).toBeVisible()
    await expect(noteCardByText(page, 'fragmenta の基本概念')).toHaveCount(0)

    // 元の初期ワークスペース（Tutorial）へ戻す
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitemradio', { name: /Tutorial/ }).click()

    await expect(noteCardByText(page, 'fragmenta の基本概念')).toBeVisible()
    await expect(noteCardByText(page, subNote)).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toContainText('Tutorial')
  })

  test('ワークスペースごとに bundleChains・layoutMode・accent が独立して切り替わる', async ({
    page,
  }) => {
    await gotoApp(page)

    const menuButton = page.getByRole('button', {
      name: 'Display and actions menu',
    })

    // 1. 初期 WS（Tutorial）で bundleChains=off / layoutMode=single / accent=blue に変更
    await menuButton.click()
    const bundleSwitch = page.getByRole('switch', {
      name: 'Bundle chained cards',
    })
    await expect(bundleSwitch).toHaveAttribute('aria-checked', 'true')
    await bundleSwitch.click()
    await expect(bundleSwitch).toHaveAttribute('aria-checked', 'false')

    await page.getByRole('button', { name: 'List layout' }).click()
    await expect(
      page.getByRole('button', { name: 'List layout' }),
    ).toHaveAttribute('aria-pressed', 'true')

    await page
      .getByRole('button', { name: /Change accent color \(current: red\)/ })
      .click()
    await page.getByRole('option', { name: 'Select blue accent color' }).click()
    await expect(page.locator('html')).toHaveAttribute('data-accent', 'blue')
    await menuButton.click()

    // 2. 新規 WS を作成すると既定値（true / masonry / red）になること
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()
    await wsDialog.getByRole('button', { name: 'Create workspace' }).click()
    const createDialog = page.getByRole('dialog', { name: 'Create workspace' })
    await expect(createDialog).toBeVisible()
    await createDialog
      .getByPlaceholder('e.g. Design notes')
      .fill('Prefs Isolated WS')
    await createDialog.getByRole('button', { name: 'Create workspace' }).click()
    await expect(createDialog).toBeHidden()
    if (await wsDialog.isVisible()) {
      await wsDialog.getByRole('button', { name: 'Close' }).click()
    }
    await expect(wsDialog).toBeHidden()

    await expect(page.locator('html')).toHaveAttribute('data-accent', 'red')
    await menuButton.click()
    await expect(bundleSwitch).toHaveAttribute('aria-checked', 'true')
    await expect(
      page.getByRole('button', { name: 'Grid layout' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await menuButton.click()

    // 3. Tutorial へ戻すと変更した設定が復元されること
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitemradio', { name: /Tutorial/ }).click()

    await expect(page.locator('html')).toHaveAttribute('data-accent', 'blue')
    await menuButton.click()
    await expect(bundleSwitch).toHaveAttribute('aria-checked', 'false')
    await expect(
      page.getByRole('button', { name: 'List layout' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('WorkspaceBasicModal と WorkspaceRemoteModal のバリデーションエラーが手動閉じトーストで表示される', async ({
    page,
  }) => {
    await gotoApp(page)

    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()

    // 1. WorkspaceBasicModal の日付フォーマット検証エラー
    await wsDialog.getByRole('button', { name: 'Create workspace' }).click()
    const basicDialog = page.getByRole('dialog', { name: 'Create workspace' })
    await expect(basicDialog).toBeVisible()

    const nameInput = basicDialog.getByPlaceholder('e.g. Design notes')
    const dateFormatInput = basicDialog.getByLabel(
      'Date format (leave empty to follow preferences)',
      { exact: true },
    )
    await nameInput.fill('Validation Test WS')
    await dateFormatInput.fill('invalid-format')
    await basicDialog.getByRole('button', { name: 'Create workspace' }).click()

    await expect(basicDialog.getByRole('alert')).toHaveCount(0)
    const alertToast = page.getByRole('alert')
    await expect(alertToast).toBeVisible()
    await expect(basicDialog).toBeVisible()
    await expect(nameInput).toHaveValue('Validation Test WS')
    await expect(dateFormatInput).toHaveValue('invalid-format')
    await alertToast.getByRole('button', { name: 'Close notification' }).click()
    await expect(alertToast).toHaveCount(0)

    await basicDialog.getByRole('button', { name: 'Close' }).click()
    const discardDialog = page.getByRole('dialog', { name: 'Confirm' })
    await expect(discardDialog).toBeVisible()
    await discardDialog
      .getByRole('button', { name: 'Discard and close' })
      .click()
    await expect(basicDialog).toBeHidden()

    // 2. WorkspaceRemoteModal の Target Workspace ID 不正形式エラー
    await wsDialog.getByRole('button', { name: 'Connect remote' }).click()
    const remoteDialog = page.getByRole('dialog', {
      name: 'Connect remote workspace',
    })
    await expect(remoteDialog).toBeVisible()

    const targetIdInput = remoteDialog.getByLabel(/Target Workspace ID/)
    await targetIdInput.fill('INVALID!')
    await remoteDialog
      .getByRole('button', { name: 'Connect remote workspace' })
      .click()

    await expect(remoteDialog.getByRole('alert')).toHaveCount(0)
    await expect(alertToast).toBeVisible()
    await expect(remoteDialog).toBeVisible()
    await expect(targetIdInput).toHaveValue('INVALID!')
    await alertToast.getByRole('button', { name: 'Close notification' }).click()
    await expect(alertToast).toHaveCount(0)
  })
})
