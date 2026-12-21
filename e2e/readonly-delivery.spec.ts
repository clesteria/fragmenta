import { expect, test } from '@playwright/test'
import { noteCardByText } from './helpers'

test.describe('公開配信・リードオンリー状態の操作境界', () => {
  test('未認証リードオンリー状態で公開ワークスペース閲覧と.json.gz出力のみ許可され編集・インポートが抑止される', async ({
    page,
  }) => {
    const ws1Payload = {
      version: 3,
      workspace: {
        id: 'ws-public-1',
        name: '公開ノート 1',
        icon: 'globe',
      },
      notes: [
        {
          id: 'pub-note-1',
          user_id: 'public-owner',
          next_note_ids: [],
          content: '公開リードオンリー付箋 A #pub',
          color: 'blue',
          is_pinned: false,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          tags: ['pub'],
        },
        {
          id: 'pub-note-2',
          user_id: 'public-owner',
          next_note_ids: [],
          content: '検索フィルタ確認用付箋 B',
          color: 'yellow',
          is_pinned: false,
          created_at: '2026-12-02T00:00:00.000Z',
          updated_at: '2026-12-02T00:00:00.000Z',
          tags: [],
        },
      ],
      tag_configs: [],
      decks: [],
    }

    const ws2Payload = {
      version: 3,
      workspace: {
        id: 'ws-public-2',
        name: '公開ノート 2',
        icon: 'book',
      },
      notes: [
        {
          id: 'pub-note-3',
          user_id: 'public-owner',
          next_note_ids: [],
          content: '公開ワークスペース 2 の付箋 C',
          color: 'green',
          is_pinned: false,
          created_at: '2026-12-03T00:00:00.000Z',
          updated_at: '2026-12-03T00:00:00.000Z',
          tags: [],
        },
      ],
      tag_configs: [],
      decks: [],
    }

    await page.addInitScript(() => {
      const publicS3Config = {
        mode: 'remote',
        provider: 's3',
        gitlabUrl: 'https://gitlab.com',
        projectId: '',
        branch: 'main',
        clientId: '',
        s3PublicUrl: 'https://pub.mock.local',
        s3Endpoint: '',
        s3Bucket: '',
        s3Region: 'auto',
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
        s3ForcePathStyle: true,
      }
      localStorage.setItem(
        'fragmenta_workspaces_v1',
        JSON.stringify([
          {
            id: 'ws-public-1',
            name: '公開ノート 1',
            icon: 'globe',
            syncFilePath: 'ws-public-1/notes.json',
            updatedAt: '2026-12-01T00:00:00.000Z',
            byosConfig: publicS3Config,
          },
          {
            id: 'ws-public-2',
            name: '公開ノート 2',
            icon: 'book',
            syncFilePath: 'ws-public-2/notes.json',
            updatedAt: '2026-12-01T00:00:00.000Z',
            byosConfig: publicS3Config,
          },
        ]),
      )
      localStorage.setItem('fragmenta_active_workspace_v1', 'ws-public-1')
    })

    await page.route('https://pub.mock.local/**', async (route) => {
      const key = new URL(route.request().url()).pathname
      if (key.endsWith('/ws-public-1/notes.json')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(ws1Payload),
        })
        return
      }
      if (key.endsWith('/ws-public-2/notes.json')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(ws2Payload),
        })
        return
      }
      await route.fulfill({ status: 404, body: 'Not Found' })
    })

    await page.goto('/')

    await expect(noteCardByText(page, '公開リードオンリー付箋 A')).toBeVisible()
    await expect(noteCardByText(page, '検索フィルタ確認用付箋 B')).toBeVisible()

    // 編集用の新規追加ボタンは非表示
    await expect(page.getByRole('button', { name: 'New card' })).toBeHidden()

    // 上部バーは件数のみ表示し、ソートメニュー・カスタム並び替えボタンは非表示
    await expect(page.getByText('2 cards')).toBeVisible()
    await expect(
      page.getByRole('button', { name: /Cards sort order/ }),
    ).toBeHidden()
    await expect(
      page.getByRole('menuitem', { name: 'Edit sort order' }),
    ).toBeHidden()

    // 操作メニューでは .json.gz エクスポートのみ許可され、インポートは非表示
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const menu = page.getByRole('menu', { name: 'Display and actions menu' })
    await expect(menu).toBeVisible()
    await expect(menu.getByText('S3-compatible (read-only)')).toBeVisible()
    await expect(
      menu.getByRole('button', { name: 'Export workspace (.json.gz)' }),
    ).toBeVisible()
    await expect(
      menu.getByRole('button', {
        name: 'Import workspace (.json.gz)',
      }),
    ).toBeHidden()

    // .json.gz エクスポートがダウンロード可能であること
    const downloadPromise = page.waitForEvent('download')
    await menu
      .getByRole('button', { name: 'Export workspace (.json.gz)' })
      .click()
    const download = await downloadPromise
    expect(download.suggestedFilename()).toMatch(
      /^fragmenta-ws-public-1-\d{8}\.json\.gz$/,
    )

    // メニューを閉じてショートカット境界を確認（n は抑止、/ は有効）
    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
    await page.keyboard.press('n')
    await expect(page.getByRole('dialog')).toBeHidden()

    await page.keyboard.press('/')
    const searchInput = page.getByPlaceholder('Keyword search...')
    await expect(searchInput).toBeFocused()
    await searchInput.fill('検索フィルタ確認用')
    await expect(noteCardByText(page, '公開リードオンリー付箋 A')).toBeHidden()
    await expect(noteCardByText(page, '検索フィルタ確認用付箋 B')).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Save current filters as deck' }),
    ).toBeHidden()
    await searchInput.fill('')

    // リードオンリー時はパンくずのチップを右クリックしても保存メニューが出ない
    await page
      .locator('aside')
      .getByRole('button', { name: 'pub', exact: true })
      .click()
    const breadcrumbBar = page.getByLabel('Active filters')
    await expect(breadcrumbBar).toContainText('pub')
    await breadcrumbBar
      .getByRole('button', { name: 'Clear tag filter: pub' })
      .click({ button: 'right' })
    await expect(
      page.getByRole('menu', { name: 'Active filter actions' }),
    ).toBeHidden()
    await page.getByRole('button', { name: 'Clear all filters' }).click()

    // 付箋を開いたフォーカスモーダルでも編集操作は非表示
    await noteCardByText(page, '公開リードオンリー付箋 A').click()
    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()
    await expect(
      focusDialog.getByRole('button', { name: 'Edit card' }),
    ).toBeHidden()
    await page.keyboard.press('Escape')
    await expect(focusDialog).toBeHidden()

    // 複数ワークスペースの切り替えが機能すること
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await page.getByRole('menuitemradio', { name: /公開ノート 2/ }).click()
    await expect(
      noteCardByText(page, '公開ワークスペース 2 の付箋 C'),
    ).toBeVisible()
  })
})
