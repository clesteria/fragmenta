import { expect, test } from '@playwright/test'
import { createNote, gotoApp, noteCardByText } from './helpers'

test.describe('BYOS（S3 / GitLab）モック検証', () => {
  test('S3 互換のバリデーション・移行保存・未同期反映・エラー表示を検証できる', async ({
    page,
  }) => {
    const s3Objects = new Map<string, { body: string; etag: string }>()
    let etagCounter = 1
    let forceNextPutError = false

    await page.route('https://s3.mock.local/**', async (route) => {
      const request = route.request()
      const method = request.method().toUpperCase()
      const url = new URL(request.url())
      const key = url.pathname

      if (method === 'GET') {
        const stored = s3Objects.get(key)
        if (!stored) {
          await route.fulfill({ status: 404, body: 'Not Found' })
          return
        }
        await route.fulfill({
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            ETag: stored.etag,
          },
          body: stored.body,
        })
        return
      }

      if (method === 'PUT') {
        if (forceNextPutError) {
          forceNextPutError = false
          await route.fulfill({
            status: 500,
            body: 'Internal Server Error',
          })
          return
        }
        const body = request.postData() ?? ''
        const nextEtag = `"etag-${etagCounter++}"`
        s3Objects.set(key, { body, etag: nextEtag })
        await route.fulfill({
          status: 200,
          headers: {
            ETag: nextEtag,
          },
          body: '',
        })
        return
      }

      await route.fulfill({ status: 200, body: '' })
    })

    await gotoApp(page)

    // 1. 保存先・外部連携モーダルを開き S3 互換を選択
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await page
      .getByRole('button', { name: 'Storage and sync settings' })
      .click()

    const settingsDialog = page.getByRole('dialog', {
      name: 'Storage',
    })
    await expect(settingsDialog).toBeVisible()

    await settingsDialog
      .getByLabel('Storage', { exact: true })
      .selectOption('s3')
    await expect(
      settingsDialog.getByRole('button', {
        name: 'View CORS & permission notes',
      }),
    ).toHaveCount(0)

    // 2. 不正 URL（https 以外）のバリデーションエラーを確認
    await settingsDialog
      .getByPlaceholder('https://<account>.r2.cloudflarestorage.com')
      .fill('http://insecure.example.com')
    await settingsDialog
      .getByRole('button', { name: 'Save storage settings' })
      .click()
    await expect(settingsDialog).toContainText('https://')

    // 3. 正常な S3 互換設定を入力して保存
    await settingsDialog
      .getByPlaceholder('https://<account>.r2.cloudflarestorage.com')
      .fill('https://s3.mock.local')
    await settingsDialog
      .getByPlaceholder('auto / ap-northeast-1')
      .fill('ap-northeast-1')
    await settingsDialog
      .getByPlaceholder('my-fragmenta-bucket')
      .fill('test-bucket')
    await settingsDialog
      .getByPlaceholder('Leave empty for public read-only')
      .fill('AKIA_MOCK_KEY')
    await settingsDialog.getByPlaceholder('••••••••').fill('SECRET_MOCK_KEY')
    await settingsDialog
      .getByRole('button', { name: 'Save storage settings' })
      .click()

    const s3NoticeDialog = page.getByRole('dialog', {
      name: 'Confirm S3-compatible storage notes',
    })
    await expect(s3NoticeDialog).toBeVisible()
    await s3NoticeDialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(s3NoticeDialog).toBeHidden()
    await expect(settingsDialog).toBeVisible()

    await settingsDialog
      .getByRole('button', { name: 'Save storage settings' })
      .click()
    await expect(s3NoticeDialog).toBeVisible()
    await s3NoticeDialog.getByRole('button', { name: 'Confirm' }).click()
    await expect(s3NoticeDialog).toBeHidden()
    await expect(settingsDialog).toBeHidden()

    // 4. 初回移行モーダルが表示され、「ローカルデータを保存して開始」で S3 へ PUT されること
    const migrationDialog = page.getByRole('dialog', {
      name: 'Confirm remote storage migration',
    })
    await expect(migrationDialog).toBeVisible()
    await migrationDialog
      .getByRole('button', { name: 'Save local data and start' })
      .click()
    await expect(migrationDialog).toBeHidden()
    expect(s3Objects.size).toBeGreaterThan(0)

    // 5. 自動同期を OFF にしてリモートモードで付箋を作成し、未同期トーストから S3 へ保存できること
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const autoSyncBtn = page.getByRole('button', { name: 'Auto sync: On' })
    await expect(autoSyncBtn).toBeVisible()
    await autoSyncBtn.click()
    await expect(
      page.getByRole('button', { name: 'Auto sync: Off' }),
    ).toBeVisible()
    await page.keyboard.press('Escape')

    const remoteNote = 'E2E S3 同期テスト付箋'
    await createNote(page, { content: remoteNote })
    await expect(noteCardByText(page, remoteNote)).toBeVisible()

    const syncButton = page.getByRole('button', {
      name: /Save unsynced changes to S3-compatible/,
    })
    await expect(syncButton).toBeVisible()
    await syncButton.click()
    await expect(syncButton).toBeHidden()

    // 6. PUT 失敗（500）時にエラー通知が表示され、未同期状態が維持されること
    forceNextPutError = true
    const errorNote = 'E2E S3 エラー検証付箋'
    await createNote(page, { content: errorNote })
    await expect(syncButton).toBeVisible()
    await syncButton.click()

    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(syncButton).toBeVisible()
  })

  test('GitLab 連携のバリデーション・公開データ取得モック・エラー通知を検証できる', async ({
    page,
  }) => {
    const remoteSampleNote = 'E2E GitLab モック公開付箋'
    let forceGitLabError = false

    const workspacesPayload = {
      workspaces: [
        {
          id: 'ws-gitlab',
          name: 'GitLab 公開ノート',
          icon: 'globe',
          syncFilePath: 'data/ws-gitlab.json',
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ],
    }

    const notesPayload = {
      notes: [
        {
          id: 'gl-note-1',
          user_id: 'gitlab-user',
          next_note_ids: [],
          content: remoteSampleNote,
          color: 'blue',
          is_pinned: false,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          tags: [],
        },
      ],
      tagConfigs: [],
      decks: [],
    }

    await page.route('https://gitlab.mock.local/api/v4/**', async (route) => {
      if (forceGitLabError) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Mock GitLab Server Error' }),
        })
        return
      }

      const url = route.request().url()
      if (url.endsWith('/projects/user%2Fnotes')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: 1, path_with_namespace: 'user/notes' }),
        })
        return
      }

      if (url.includes('workspaces.json')) {
        const base64 = Buffer.from(
          JSON.stringify(workspacesPayload),
          'utf-8',
        ).toString('base64')
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            content: base64,
            encoding: 'base64',
            commit_id: 'commit-ws-1',
          }),
        })
        return
      }

      if (url.includes('ws-gitlab.json')) {
        const base64 = Buffer.from(
          JSON.stringify(notesPayload),
          'utf-8',
        ).toString('base64')
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            content: base64,
            encoding: 'base64',
            commit_id: 'commit-notes-1',
          }),
        })
        return
      }

      await route.fulfill({ status: 404, body: 'Not Found' })
    })

    await gotoApp(page)

    // 1. 保存先・外部連携モーダルを開き GitLab を選択
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await page
      .getByRole('button', { name: 'Storage and sync settings' })
      .click()

    const settingsDialog = page.getByRole('dialog', {
      name: 'Storage',
    })
    await expect(settingsDialog).toBeVisible()

    await settingsDialog
      .getByLabel('Storage', { exact: true })
      .selectOption('gitlab')

    // 2. 不正 URL のバリデーションエラーを確認
    await settingsDialog
      .getByPlaceholder('https://gitlab.com')
      .fill('http://invalid-gitlab.example')
    await settingsDialog
      .getByRole('button', { name: 'Save storage settings' })
      .click()
    await expect(settingsDialog).toContainText('https://')

    // 3. 公開閲覧用（Client ID 未入力）のモック GitLab 設定を保存
    await settingsDialog
      .getByPlaceholder('https://gitlab.com')
      .fill('https://gitlab.mock.local')
    await settingsDialog
      .getByPlaceholder('username/my-notes')
      .fill('user/notes')
    await settingsDialog
      .getByRole('button', { name: 'Save storage settings' })
      .click()
    await expect(settingsDialog).toBeHidden()

    // 4. GitLab モックから読み込まれた公開ワークスペースへ切り替わり、公開付箋が表示されること
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toContainText('GitLab 公開ノート', { timeout: 10000 })
    await page.reload()
    await expect(noteCardByText(page, remoteSampleNote)).toBeVisible({
      timeout: 10000,
    })

    // 5. リロード前に API エラーを発生させ、エラー通知が表示されること
    forceGitLabError = true
    await page.reload()
    await expect(page.getByRole('alert').first()).toBeVisible()
  })

  test('S3 設定の再保存時も毎回注意点確認ダイアログが先に表示され、Confirm 後に切り替え確認へ遷移する', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      if (!localStorage.getItem('__e2e_s3_notice_init_done')) {
        localStorage.setItem(
          'fragmenta_byos_config_v1',
          JSON.stringify({
            mode: 'remote',
            provider: 's3',
            gitlabUrl: 'https://gitlab.com',
            projectId: '',
            branch: 'main',
            filePath: 'fragmenta/data.json',
            clientId: '',
            s3Endpoint: 'https://s3.mock.local',
            s3Region: 'ap-northeast-1',
            s3Bucket: 'test-bucket',
            s3Prefix: 'initial',
            s3AccessKeyId: '',
            s3SecretAccessKey: '',
            s3ForcePathStyle: true,
            s3PublicUrl: '',
          }),
        )
        localStorage.setItem('__e2e_s3_notice_init_done', '1')
      }
    })

    await page.route('https://s3.mock.local/**', async (route) => {
      await route.fulfill({ status: 404, body: 'Not Found' })
    })

    await page.goto('/')

    const menuButton = page.getByRole('button', {
      name: 'Display and actions menu',
    })
    await expect(menuButton).toBeVisible()
    await menuButton.click()
    await page
      .getByRole('button', { name: 'Storage and sync settings' })
      .click()

    const settingsDialog = page.getByRole('dialog', {
      name: 'Storage',
    })
    await expect(settingsDialog).toBeVisible()

    // 保存先ターゲットが変わる設定（Key prefix）を変更して保存
    await settingsDialog
      .getByRole('textbox', { name: 'Key prefix (optional)' })
      .fill('next-prefix')
    await settingsDialog
      .getByRole('button', { name: 'Save storage settings' })
      .click()

    // S3 注意点確認ダイアログが切り替え確認より先に表示される
    const s3NoticeDialog = page.getByRole('dialog', {
      name: 'Confirm S3-compatible storage notes',
    })
    const switchConfirmDialog = page.getByRole('dialog', {
      name: 'Confirm backup before switching storage',
    })
    await expect(s3NoticeDialog).toBeVisible()
    await expect(switchConfirmDialog).toBeHidden()

    // Confirm 後に切り替え確認ダイアログへ遷移する
    await s3NoticeDialog.getByRole('button', { name: 'Confirm' }).click()
    await expect(s3NoticeDialog).toBeHidden()
    await expect(switchConfirmDialog).toBeVisible()

    await switchConfirmDialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(switchConfirmDialog).toBeHidden()
    await expect(settingsDialog).toBeVisible()
  })
})
