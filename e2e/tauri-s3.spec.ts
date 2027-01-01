import { expect, test } from '@playwright/test'
import { TAURI_BASE_URL, gotoTauriApp, installTauriMock } from './tauriMock'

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

    // ワークスペース一覧の行メニューから Remote settings モーダルを開く
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()
    await wsDialog
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click()
    await page.getByRole('menuitem', { name: 'Remote settings' }).click()

    const editDialog = page.getByRole('dialog', { name: 'Remote settings' })
    await expect(editDialog).toBeVisible()

    // Storage を S3-compatible に切り替え
    await editDialog.getByRole('combobox', { name: 'Storage' }).click()
    await page
      .getByRole('option', { name: 'S3-compatible', exact: true })
      .click()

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
    await expect(accessKeyInput).toHaveAttribute('placeholder', 'Access Key ID')
    await expect(secretKeyInput).toHaveAttribute('placeholder', '••••••••')
    await expect(editDialog).toContainText(
      'Auth status: Not set (keys required)',
    )

    // Endpoint / Bucket のみ入力し、キー未設定のまま保存するとブロックされること
    const endpointInput = editDialog.getByLabel('Endpoint URL')
    const bucketInput = editDialog.getByLabel('Bucket name')
    await endpointInput.fill('https://s3.example.com')
    await bucketInput.fill('my-fragmenta-bucket')
    await editDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(editDialog.getByRole('alert')).toHaveCount(0)
    const alertToast = page.getByRole('alert')
    await expect(alertToast).toBeVisible()
    await expect(alertToast).toContainText('Access Key ID')
    await expect(editDialog).toBeVisible()
    await expect(endpointInput).toHaveValue('https://s3.example.com')
    await expect(bucketInput).toHaveValue('my-fragmenta-bucket')
    await page.waitForTimeout(3800)
    await expect(alertToast).toBeVisible()
    await alertToast.getByRole('button', { name: 'Close notification' }).click()
    await expect(alertToast).toHaveCount(0)

    // キーを入力して保存すると S3 注意確認ダイアログが開き、CORS / Public Read 項目が非表示で credentials.json 保存の文言になっていること
    await accessKeyInput.fill('AKIA_TEST_KEY')
    await secretKeyInput.fill('SECRET_TEST_KEY')
    await editDialog.getByRole('button', { name: 'Save changes' }).click()

    const confirmDialog = page.getByRole('dialog', {
      name: 'Confirm S3-compatible storage notes',
    })
    await expect(confirmDialog).toBeVisible()
    await expect(confirmDialog).not.toContainText('CORS')
    await expect(confirmDialog).not.toContainText('Public Read')
    await expect(confirmDialog).not.toContainText('s3:ListBucket')
    await expect(confirmDialog).toContainText('credentials.json')
    await confirmDialog.getByRole('button', { name: 'Confirm' }).click()
    await expect(editDialog).toBeHidden()

    // 再度 Remote settings を開き、Remove keys を押すと Storage が Local に切り替わること
    await wsDialog
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click()
    await page.getByRole('menuitem', { name: 'Remote settings' }).click()
    await expect(editDialog).toBeVisible()
    await expect(
      editDialog.getByRole('combobox', { name: 'Storage' }),
    ).toContainText('S3-compatible')
    await editDialog.getByRole('button', { name: 'Remove keys' }).click()
    await expect(
      editDialog.getByRole('combobox', { name: 'Storage' }),
    ).toContainText('Local')
  })

  test('未認証リモート Workspace 時は PublicAuthModal を経由せず Remote settings モーダルへ直結する', async ({
    page,
  }) => {
    const initialWorkspaces = [
      {
        id: 'wsremote1',
        name: 'Unauth Remote',
        syncFilePath: 'wsremote1/notes.json',
        updatedAt: '2026-01-01T00:00:00.000Z',
        byosConfig: {
          mode: 'remote',
          provider: 'gitlab',
          gitlabUrl: 'https://gitlab.example.com',
          projectId: 'group/repo',
          branch: 'main',
          clientId: 'cid-tauri',
          s3Endpoint: '',
          s3Region: 'auto',
          s3Bucket: '',
          s3AccessKeyId: '',
          s3SecretAccessKey: '',
          s3ForcePathStyle: true,
          s3PublicUrl: '',
        },
      },
    ]

    await installTauriMock(page, {
      initialKv: {
        settings: JSON.stringify({
          fragmenta_workspaces_v1: JSON.stringify(initialWorkspaces),
          fragmenta_active_workspace_v1: 'wsremote1',
        }),
      },
      customHandlers: {
        http_request: () => ({
          status: 404,
          headers: {},
          bodyBase64: '',
        }),
      },
    })
    await page.goto(TAURI_BASE_URL)
    await expect(
      page.getByRole('button', { name: 'Display and actions menu' }),
    ).toBeVisible()

    // TopActionBar の認証・設定導線から PublicAuthModal を経由せず Remote settings が直接開くこと
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await page.getByRole('button', { name: 'Unlock editing' }).click()

    await expect(
      page.getByRole('dialog', { name: 'Authenticate for editing' }),
    ).toHaveCount(0)
    await expect(
      page.getByRole('dialog', { name: 'Manage workspaces' }),
    ).toHaveCount(0)
    const remoteDialog = page.getByRole('dialog', { name: 'Remote settings' })
    await expect(remoteDialog).toBeVisible()
    await expect(
      remoteDialog.getByRole('combobox', { name: 'Storage' }),
    ).toContainText('GitLab')
  })
})
