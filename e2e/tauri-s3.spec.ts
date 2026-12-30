import { expect, test } from '@playwright/test'
import { gotoTauriApp, installTauriMock } from './tauriMock'

test.describe('Tauri ビルド S3 設定（公開閲覧廃止・キー必須化）', () => {
  test('Public read URL 非表示・文言変更・キーなし保存ブロック・Remove keys 時の local 切替', async ({
    page,
  }) => {
    await installTauriMock(page, {
      customHandlers: {
        http_request: () => ({
          status: 404,
          headers: {},
          bodyBase64: '',
        }),
      },
    })
    await gotoTauriApp(page)

    // ワークスペース編集モーダルを開く
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()
    await wsDialog
      .getByRole('button', { name: /^Edit / })
      .first()
      .click()

    const editDialog = page.getByRole('dialog', { name: 'Edit workspace' })
    await expect(editDialog).toBeVisible()

    // Storage を S3-compatible に切り替え
    await editDialog.getByLabel('Storage').selectOption('s3')

    // Public read URL 欄が非表示であること
    await expect(
      editDialog.getByLabel('Public read URL (optional, for R2.dev / CDN)'),
    ).toHaveCount(0)

    // アクセスキー関連ラベル・プレースホルダ・Auth status の確認
    const accessKeyInput = editDialog.getByLabel('Access Key ID', {
      exact: true,
    })
    const secretKeyInput = editDialog.getByLabel('Secret Access Key', {
      exact: true,
    })
    await expect(accessKeyInput).toBeVisible()
    await expect(secretKeyInput).toBeVisible()
    await expect(accessKeyInput).toHaveAttribute(
      'placeholder',
      'Access Key ID',
    )
    await expect(secretKeyInput).toHaveAttribute('placeholder', '••••••••')
    await expect(editDialog).toContainText(
      'Auth status: Not set (keys required)',
    )

    // Endpoint / Bucket のみ入力し、キー未設定のまま保存するとブロックされること
    await editDialog
      .getByLabel('Endpoint URL')
      .fill('https://s3.example.com')
    await editDialog.getByLabel('Bucket name').fill('my-fragmenta-bucket')
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog.getByRole('alert')).toContainText(
      'Access Key ID',
    )

    // キーを入力して保存すると S3 注意確認ダイアログが開き、Public Read 項目が非表示であること
    await accessKeyInput.fill('AKIA_TEST_KEY')
    await secretKeyInput.fill('SECRET_TEST_KEY')
    await editDialog.getByRole('button', { name: 'Save changes' }).click()

    const confirmDialog = page.getByRole('dialog', {
      name: 'Confirm S3-compatible storage notes',
    })
    await expect(confirmDialog).toBeVisible()
    await expect(confirmDialog).not.toContainText('Public Read')
    await expect(confirmDialog).not.toContainText('s3:ListBucket')
    await confirmDialog.getByRole('button', { name: 'Confirm' }).click()
    await expect(editDialog).toBeHidden()

    // 再度 Edit workspace を開き、Remove keys を押すと Storage が Local に切り替わること
    await wsDialog
      .getByRole('button', { name: /^Edit / })
      .first()
      .click()
    await expect(editDialog).toBeVisible()
    await expect(editDialog.getByLabel('Storage')).toHaveValue('s3')
    await editDialog.getByRole('button', { name: 'Remove keys' }).click()
    await expect(editDialog.getByLabel('Storage')).toHaveValue('local')
  })
})
