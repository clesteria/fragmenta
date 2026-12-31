import { expect, test } from '@playwright/test'
import { createNote, noteCardByText } from './helpers'
import { gotoTauriApp, installTauriMock } from './tauriMock'

test.describe('Tauri ビルド E2E モック検証', () => {
  test('IPC モック注入時に Tauri ビルドとして起動し、保存・ワークスペース設定モーダル操作ができる', async ({
    page,
  }) => {
    const mock = await installTauriMock(page)
    await gotoTauriApp(page)

    expect(mock.invokedCommands).toContain('kv_load_all')

    // ワークスペース設定モーダルでデスクトップ向けローカル保存先文言が表示されること
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()
    await wsDialog
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click()
    await page.getByRole('menuitem', { name: 'Remote settings' }).click()

    const settingsDialog = page.getByRole('dialog', { name: 'Remote settings' })
    await expect(settingsDialog).toBeVisible()
    await expect(settingsDialog).toContainText(
      'ローカルのアプリデータ領域に保存される',
    )

    await settingsDialog.getByRole('button', { name: 'Close' }).click()
    await expect(settingsDialog).toBeHidden()
    await wsDialog.getByRole('button', { name: 'Close' }).click()
    await expect(wsDialog).toBeHidden()

    // 新規カード作成が Tauri モック IPC（snapshot_save）経由で保存されリロード後も維持されること
    const noteText = 'Tauri モック永続化テスト'
    await createNote(page, { content: noteText })
    await expect(noteCardByText(page, noteText)).toBeVisible()
    await expect
      .poll(() => mock.invokedCommands.includes('snapshot_save'))
      .toBe(true)

    await page.reload()
    await expect(noteCardByText(page, noteText)).toBeVisible()
  })
})
