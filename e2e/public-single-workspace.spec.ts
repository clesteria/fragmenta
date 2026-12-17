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
    await expect(noteCardByText(page, '単一ワークスペース公開付箋')).toBeVisible()
    await expect(page.getByText('公開シングルWS')).toBeVisible()

    // リロードしてキャッシュ復元 + 304 Not Modified でもリモートメタ情報が保持されること
    await page.reload()
    await expect(noteCardByText(page, '単一ワークスペース公開付箋')).toBeVisible()
    await expect(page.getByText('公開シングルWS')).toBeVisible()
  })
})
