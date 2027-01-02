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

    // 1. ワークスペース管理→編集モーダルを開き S3 互換を選択
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()
    await wsDialog
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click()
    await page.getByRole('menuitem', { name: 'Remote settings' }).click()

    const settingsDialog = page.getByRole('dialog', {
      name: 'Remote settings',
    })
    await expect(settingsDialog).toBeVisible()

    await settingsDialog
      .getByRole('combobox', { name: 'Storage', exact: true })
      .click()
    await page
      .getByRole('option', { name: 'S3-compatible', exact: true })
      .click()

    // 2. 不正 URL（https 以外）のバリデーションエラーを確認
    await settingsDialog
      .getByPlaceholder('e.g. https://<account>.r2.cloudflarestorage.com')
      .fill('http://insecure.example.com')
    await settingsDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('alert')).toContainText('https://')
    await page.getByRole('button', { name: 'Close notification' }).click()

    // 3. 正常な S3 互換設定を入力して保存
    await settingsDialog
      .getByPlaceholder('e.g. https://<account>.r2.cloudflarestorage.com')
      .fill('https://s3.mock.local')
    await settingsDialog
      .getByPlaceholder('auto / ap-northeast-1')
      .fill('ap-northeast-1')
    await settingsDialog
      .getByPlaceholder('e.g. my-fragmenta-bucket')
      .fill('test-bucket')
    await settingsDialog
      .getByPlaceholder('Leave empty for public read-only')
      .fill('AKIA_MOCK_KEY')
    await settingsDialog.getByPlaceholder('••••••••').fill('SECRET_MOCK_KEY')
    await settingsDialog.getByRole('button', { name: 'Save changes' }).click()

    const s3NoticeDialog = page.getByRole('dialog', {
      name: 'Confirm S3-compatible storage notes',
    })
    await expect(s3NoticeDialog).toBeVisible()
    await s3NoticeDialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(s3NoticeDialog).toBeHidden()
    await expect(settingsDialog).toBeVisible()

    await settingsDialog.getByRole('button', { name: 'Save changes' }).click()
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
    await expect
      .poll(() => s3Objects.size, { timeout: 10000 })
      .toBeGreaterThan(0)

    await expect(wsDialog).toBeVisible()
    await wsDialog.getByRole('button', { name: 'Close' }).click()
    await expect(wsDialog).toBeHidden()

    // 5. リモート設定モーダルから自動同期を OFF にして付箋を作成し、未同期トーストから S3 へ保存できること
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialogForSync = page.getByRole('dialog', {
      name: 'Manage workspaces',
    })
    await expect(wsDialogForSync).toBeVisible()
    await wsDialogForSync
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click()
    await page.getByRole('menuitem', { name: 'Remote settings' }).click()
    const syncSettingsDialog = page.getByRole('dialog', {
      name: 'Remote settings',
    })
    await expect(syncSettingsDialog).toBeVisible()
    const autoSyncCheckbox = syncSettingsDialog.getByLabel('Auto sync')
    await expect(autoSyncCheckbox).toBeChecked()
    await autoSyncCheckbox.uncheck()
    await syncSettingsDialog
      .getByRole('button', { name: 'Save changes' })
      .click()
    await expect(
      page.getByRole('dialog', { name: 'Confirm S3-compatible storage notes' }),
    ).toHaveCount(0)
    await expect(syncSettingsDialog).toBeHidden()
    await wsDialogForSync.getByRole('button', { name: 'Close' }).click()
    await expect(wsDialogForSync).toBeHidden()

    const remoteNote = 'E2E S3 同期テスト付箋'
    await createNote(page, { content: remoteNote })
    await expect(noteCardByText(page, remoteNote)).toBeVisible()

    const actionMenuBtn = page.getByRole('button', {
      name: 'Display and actions menu',
    })
    const actionMenu = page.getByRole('dialog', {
      name: 'Display and actions menu',
    })
    const notificationsItem = actionMenu.getByRole('button', {
      name: 'Notifications',
    })
    const notificationList = page.getByRole('dialog', {
      name: 'Notification list',
    })
    const clickSaveFromNotifications = async () => {
      await actionMenuBtn.click()
      await expect(notificationsItem).toBeEnabled()
      await notificationsItem.click()
      await expect(notificationList).toBeVisible()
      await notificationList
        .getByRole('button', { name: 'Save to remote' })
        .click()
      await expect(notificationList).toBeHidden()
    }

    await clickSaveFromNotifications()
    // 同期完了後は通知 0 件のため Notifications が disabled に戻る
    await actionMenuBtn.click()
    await expect(notificationsItem).toBeDisabled()
    await page.keyboard.press('Escape')

    // 6. PUT 失敗（500）時にエラー通知が表示され、未同期状態が維持されること
    forceNextPutError = true
    const errorNote = 'E2E S3 エラー検証付箋'
    await createNote(page, { content: errorNote })
    await clickSaveFromNotifications()

    await expect(page.getByRole('alert').first()).toBeVisible()
    await actionMenuBtn.click()
    await expect(notificationsItem).toBeEnabled()
    await notificationsItem.click()
    await expect(
      notificationList.getByRole('button', { name: 'Save to remote' }),
    ).toBeVisible()

    // Notification list 表示中に背後のカードをホバーしても、重なり領域では Notification list が前面に維持されること
    const overlapTarget = await page.evaluate(() => {
      const dialog = document.querySelector(
        '[role="dialog"][aria-label="Notification list"]',
      )
      if (!dialog) return null
      const dRect = dialog.getBoundingClientRect()
      const cards = Array.from(document.querySelectorAll('main article'))
      for (const card of cards) {
        const cRect = card.getBoundingClientRect()
        const left = Math.max(dRect.left, cRect.left)
        const right = Math.min(dRect.right, cRect.right)
        const top = Math.max(dRect.top, cRect.top)
        const bottom = Math.min(dRect.bottom, cRect.bottom)
        if (right - left <= 2 || bottom - top <= 2) continue
        // カードが通知パネルの外にも露出している位置をホバー対象に選ぶ
        const hoverX = cRect.left + cRect.width / 2
        const hoverY =
          cRect.bottom > dRect.bottom + 4
            ? Math.min(cRect.bottom - 4, dRect.bottom + 20)
            : top + (bottom - top) / 2
        return {
          hoverX,
          hoverY,
          checkX: left + (right - left) / 2,
          checkY: top + (bottom - top) / 2,
        }
      }
      return null
    })
    expect(overlapTarget).not.toBeNull()
    if (overlapTarget) {
      await page.mouse.move(overlapTarget.hoverX, overlapTarget.hoverY)
      const isCoveredByNotificationList = await page.evaluate(
        ({ checkX, checkY }) => {
          const dialog = document.querySelector(
            '[role="dialog"][aria-label="Notification list"]',
          )
          const topEl = document.elementFromPoint(checkX, checkY)
          return Boolean(dialog && topEl && dialog.contains(topEl))
        },
        overlapTarget,
      )
      expect(isCoveredByNotificationList).toBe(true)
    }
  })

  test('Connect remote モードで指定した autoSync 設定が接続後ワークスペースへ引き継がれる', async ({
    page,
  }) => {
    const remoteNote = 'E2E S3 接続引き継ぎテスト付箋'
    const notesPayload = {
      version: 3,
      workspace: {
        id: 'wsconnsync01',
        name: 'Connected Sync WS',
        icon: 'cloud',
      },
      notes: [
        {
          id: 'conn-note-1',
          user_id: 's3-user',
          next_note_ids: [],
          content: remoteNote,
          color: 'default',
          is_pinned: false,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          tags: [],
        },
      ],
      decks: [],
    }

    await page.route('https://s3-connect.mock.local/**', async (route) => {
      const request = route.request()
      const method = request.method().toUpperCase()
      if (method === 'GET') {
        await route.fulfill({
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            ETag: '"etag-connect-1"',
          },
          body: JSON.stringify(notesPayload),
        })
        return
      }
      await route.fulfill({ status: 200, body: '' })
    })

    await gotoApp(page)

    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()

    await wsDialog.getByRole('button', { name: 'Connect remote' }).click()
    const connectDialog = page.getByRole('dialog', {
      name: 'Connect remote workspace',
    })
    await expect(connectDialog).toBeVisible()

    await connectDialog
      .getByPlaceholder('e.g. a1b2c3d4e5f6')
      .fill('wsconnsync01')
    await connectDialog
      .getByRole('combobox', { name: 'Storage', exact: true })
      .click()
    await page
      .getByRole('option', { name: 'S3-compatible', exact: true })
      .click()

    await connectDialog
      .getByPlaceholder('e.g. https://<account>.r2.cloudflarestorage.com')
      .fill('https://s3-connect.mock.local')
    await connectDialog
      .getByPlaceholder('auto / ap-northeast-1')
      .fill('ap-northeast-1')
    await connectDialog
      .getByPlaceholder('e.g. my-fragmenta-bucket')
      .fill('test-bucket')
    await connectDialog
      .getByPlaceholder('Leave empty for public read-only')
      .fill('AKIA_CONN')
    await connectDialog.getByPlaceholder('••••••••').fill('SECRET_CONN')

    const autoSyncCheckbox = connectDialog.getByLabel('Auto sync')
    await expect(autoSyncCheckbox).toBeChecked()
    await autoSyncCheckbox.uncheck()

    await connectDialog
      .getByRole('button', { name: 'Connect remote workspace' })
      .click()
    const s3NoticeDialog = page.getByRole('dialog', {
      name: 'Confirm S3-compatible storage notes',
    })
    await expect(s3NoticeDialog).toBeVisible()
    await s3NoticeDialog.getByRole('button', { name: 'Confirm' }).click()
    await expect(s3NoticeDialog).toBeHidden()
    await expect(connectDialog).toBeHidden()

    await expect(noteCardByText(page, remoteNote)).toBeVisible()

    // 接続後のワークスペースの Remote settings で Auto sync が OFF になっていること
    await expect(wsDialog).toBeVisible()
    await wsDialog
      .getByRole('button', { name: 'Actions for Connected Sync WS' })
      .click()
    await page.getByRole('menuitem', { name: 'Remote settings' }).click()
    const settingsDialog = page.getByRole('dialog', {
      name: 'Remote settings',
    })
    await expect(settingsDialog).toBeVisible()
    await expect(settingsDialog.getByLabel('Auto sync')).not.toBeChecked()
  })

  test('GitLab 連携のバリデーション・公開データ取得モック・エラー通知を検証できる', async ({
    page,
  }) => {
    const remoteSampleNote = 'E2E GitLab モック公開付箋'
    let forceGitLabError = false

    const notesPayload = {
      version: 3,
      workspace: {
        id: 'mock-gitlab-ws',
        name: 'GitLab 公開ノート',
        icon: 'globe',
      },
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

      if (url.includes('notes.json')) {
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

    // 1. ワークスペース管理→編集モーダルを開き GitLab を選択
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()
    await wsDialog
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click()
    await page.getByRole('menuitem', { name: 'Remote settings' }).click()

    const settingsDialog = page.getByRole('dialog', {
      name: 'Remote settings',
    })
    await expect(settingsDialog).toBeVisible()

    await settingsDialog
      .getByRole('combobox', { name: 'Storage', exact: true })
      .click()
    await page.getByRole('option', { name: 'GitLab', exact: true }).click()

    // 2. 不正 URL のバリデーションエラーを確認
    await settingsDialog
      .getByPlaceholder('https://gitlab.com')
      .fill('http://invalid-gitlab.example')
    await settingsDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByRole('alert')).toContainText('https://')
    await page.getByRole('button', { name: 'Close notification' }).click()

    // 3. 公開閲覧用（Client ID 未入力）のモック GitLab 設定を保存
    await settingsDialog
      .getByPlaceholder('https://gitlab.com')
      .fill('https://gitlab.mock.local')
    await settingsDialog
      .getByPlaceholder('e.g. username/my-notes')
      .fill('user/notes')
    await settingsDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(settingsDialog).toBeHidden()
    await expect(wsDialog).toBeVisible()
    await wsDialog.getByRole('button', { name: 'Close' }).click()
    await expect(wsDialog).toBeHidden()

    // 4. GitLab モックから読み込まれた公開ワークスペースへ切り替わり、公開付箋が表示されること
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toContainText('GitLab 公開ノート', { timeout: 10000 })
    await page.reload()
    await expect(noteCardByText(page, remoteSampleNote)).toBeVisible({
      timeout: 10000,
    })

    // 5. API エラーを発生させて手動同期を実行し、エラー通知が表示されること
    forceGitLabError = true
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await page.getByRole('button', { name: 'Sync now' }).click()
    await expect(page.getByRole('alert').first()).toBeVisible()
  })
})
