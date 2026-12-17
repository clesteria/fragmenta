import { expect, test } from '@playwright/test'
import { noteCardByText } from './helpers'

test.use({ baseURL: 'http://127.0.0.1:4175' })

test.describe('単一ワークスペース公開モードのリモートメタ永続化', () => {
  test('初回取得した workspace.name がリロード（304 / キャッシュ復元）後も保持される', async ({
    page,
  }) => {
    const payload = {
      version: 3,
      workspace: {
        id: 'default',
        name: '公開シングルWS',
        icon: 'globe',
        showNoteDate: true,
      },
      notes: [
        {
          id: 'pub-single-1',
          user_id: 'public-owner',
          next_note_ids: [],
          content: '単一ワークスペース公開付箋 #single',
          color: 'blue',
          is_pinned: false,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          tags: ['single'],
        },
      ],
      tag_configs: [],
      decks: [],
    }

    await page.route('https://pub.mock.local/**', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/default/notes.json')) {
        const ifNoneMatch = route.request().headers()['if-none-match']
        if (ifNoneMatch === '"single-etag-1"') {
          await route.fulfill({
            status: 304,
            headers: { ETag: '"single-etag-1"' },
          })
          return
        }
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { ETag: '"single-etag-1"' },
          body: JSON.stringify(payload),
        })
        return
      }
      await route.fulfill({ status: 404, body: 'Not Found' })
    })

    await page.goto('/')
    await expect(
      noteCardByText(page, '単一ワークスペース公開付箋'),
    ).toBeVisible()
    await expect(page.getByText('公開シングルWS')).toBeVisible()

    // リロードしてキャッシュ復元 + 304 Not Modified でもリモートメタ情報が保持されること
    await page.reload()
    await expect(
      noteCardByText(page, '単一ワークスペース公開付箋'),
    ).toBeVisible()
    await expect(page.getByText('公開シングルWS')).toBeVisible()
  })

  test('未認証時はワークスペース切替が非表示で、公開ワークスペース認証後に解放される', async ({
    page,
  }) => {
    const payload = {
      version: 3,
      workspace: {
        id: 'default',
        name: '公開シングルWS',
        icon: 'globe',
      },
      notes: [
        {
          id: 'pub-single-auth-1',
          user_id: 'public-owner',
          next_note_ids: [],
          content: '認証アンロック検証用付箋',
          color: 'blue',
          is_pinned: false,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          tags: [],
        },
      ],
      tag_configs: [],
      decks: [],
    }

    await page.route('https://pub.mock.local/**', async (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/default/notes.json')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(payload),
        })
        return
      }
      await route.fulfill({ status: 404, body: 'Not Found' })
    })

    await page.goto('/')
    await expect(noteCardByText(page, '認証アンロック検証用付箋')).toBeVisible()

    // 未認証時は閲覧専用でワークスペース切替ボタンが非表示
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toBeHidden()
    await expect(page.getByRole('button', { name: 'New card' })).toBeHidden()

    // 認証モーダルを開いて S3 キーを入力し編集モードへ移行する
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const menu = page.getByRole('menu', { name: 'Display and actions menu' })
    await menu.getByRole('button', { name: 'Unlock editing' }).click()

    const authDialog = page.getByRole('dialog', {
      name: 'Authenticate for editing',
    })
    await expect(authDialog).toBeVisible()
    await authDialog.getByLabel('Access Key ID').fill('test-access-key')
    await authDialog.getByLabel('Secret Access Key').fill('test-secret-key')
    await authDialog.getByRole('button', { name: 'Unlock editing' }).click()
    await expect(authDialog).toBeHidden()

    // 認証後は編集操作とワークスペース切替機能が解放される
    await expect(page.getByRole('button', { name: 'New card' })).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toBeVisible()

    // 新しいワークスペースを追加して切り替え、リロード後もそのワークスペースが維持されること
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitem', { name: 'Workspace' }).click()
    const wsDialog = page.getByRole('dialog', { name: 'Manage workspaces' })
    await expect(wsDialog).toBeVisible()
    await wsDialog.getByRole('button', { name: 'Create workspace' }).click()

    const createDialog = page.getByRole('dialog', { name: 'Create workspace' })
    await expect(createDialog).toBeVisible()
    await createDialog
      .getByPlaceholder('e.g. Design notes')
      .fill('追加ローカルWS')
    await createDialog.getByRole('button', { name: 'Create' }).click()
    await expect(createDialog).toBeHidden()
    await wsDialog.getByRole('button', { name: 'Close' }).click()
    await expect(wsDialog).toBeHidden()

    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toContainText('追加ローカルWS')

    await page.reload()
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toContainText('追加ローカルWS')
    await expect(page.getByRole('button', { name: 'New card' })).toBeVisible()
  })
})
