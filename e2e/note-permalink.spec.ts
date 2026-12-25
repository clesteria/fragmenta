import { expect, test } from '@playwright/test'
import { createNote, noteCardByText } from './helpers'

test.describe('付箋 UUID パーマリンク共有（VITE_ENABLE_SHARE_LINK=true）', () => {
  test.use({ baseURL: 'http://127.0.0.1:4174' })

  test('GitLab 公開リポジトリでパーマリンク直開き・replaceState除去・フォーカス/一覧の共有とsキーが動作する', async ({
    page,
  }) => {
    const ws1Payload = {
      version: 3,
      workspace: {
        id: 'ws-1',
        name: '公開スペース 1',
        icon: 'globe',
      },
      notes: [
        {
          id: 'note-1-1',
          user_id: 'owner',
          next_note_ids: [],
          content: 'ワークスペース 1 の付箋',
          color: 'blue',
          is_pinned: false,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          tags: [],
        },
      ],
      decks: [],
    }

    const ws2Payload = {
      version: 3,
      workspace: {
        id: 'ws-2',
        name: '公開スペース 2',
        icon: 'book',
      },
      notes: [
        {
          id: 'note-2-1',
          user_id: 'owner',
          next_note_ids: [],
          content: 'パーマリンク直開き対象の付箋',
          color: 'green',
          is_pinned: false,
          created_at: '2026-12-02T00:00:00.000Z',
          updated_at: '2026-12-02T00:00:00.000Z',
          tags: [],
        },
      ],
      decks: [],
    }

    await page.addInitScript(() => {
      const publicGitLabConfig = {
        mode: 'remote',
        provider: 'gitlab',
        gitlabUrl: 'https://gitlab.mock.local',
        projectId: 'user/public-notes',
        branch: 'main',
        clientId: '',
        s3Endpoint: '',
        s3Region: 'auto',
        s3Bucket: '',
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
        s3ForcePathStyle: false,
        s3PublicUrl: '',
      }
      localStorage.setItem(
        'fragmenta_workspaces_v1',
        JSON.stringify([
          {
            id: 'ws-1',
            name: '公開スペース 1',
            icon: 'globe',
            syncFilePath: 'ws-1/notes.json',
            updatedAt: '2026-12-01T00:00:00.000Z',
            byosConfig: publicGitLabConfig,
          },
          {
            id: 'ws-2',
            name: '公開スペース 2',
            icon: 'book',
            syncFilePath: 'ws-2/notes.json',
            updatedAt: '2026-12-01T00:00:00.000Z',
            byosConfig: publicGitLabConfig,
          },
        ]),
      )
      localStorage.setItem('fragmenta_active_workspace_v1', 'ws-1')
      const copied: string[] = []
      ;(globalThis as unknown as { __copiedLinks: string[] }).__copiedLinks =
        copied
      try {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text: string) => {
              copied.push(text)
            },
          },
        })
      } catch {
        const nav = navigator as unknown as {
          clipboard?: { writeText: (text: string) => Promise<void> }
        }
        if (nav.clipboard) {
          nav.clipboard.writeText = async (text: string) => {
            copied.push(text)
          }
        }
      }
    })

    await page.route('https://gitlab.mock.local/api/v4/**', async (route) => {
      const url = route.request().url()
      if (url.endsWith('/projects/user%2Fpublic-notes')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            id: 1,
            path_with_namespace: 'user/public-notes',
            visibility: 'public',
          }),
        })
        return
      }
      if (url.includes('ws-1') && url.includes('notes.json')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            content: Buffer.from(JSON.stringify(ws1Payload)).toString('base64'),
            encoding: 'base64',
            commit_id: 'c-1',
          }),
        })
        return
      }
      if (url.includes('ws-2') && url.includes('notes.json')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            content: Buffer.from(JSON.stringify(ws2Payload)).toString('base64'),
            encoding: 'base64',
            commit_id: 'c-2',
          }),
        })
        return
      }
      await route.fulfill({ status: 404, body: 'Not Found' })
    })

    await page.goto('/?ws=ws-2&note=note-2-1')

    // 該当ワークスペースの付箋がフォーカスモーダルで直開きされること
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('パーマリンク直開き対象の付箋')

    // 表示完了後に URL クエリが除去されていること
    await expect.poll(() => new URL(page.url()).search).toBe('')

    // フォーカスモーダルの共有 FAB と s キーでパーマリンクをコピーできること
    await dialog.getByRole('button', { name: 'Copy share link' }).click()
    await expect(page.getByText('Share link copied')).toBeVisible()
    await page.keyboard.press('s')

    const copiedInFocus = await page.evaluate(
      () =>
        (globalThis as unknown as { __copiedLinks: string[] }).__copiedLinks,
    )
    expect(copiedInFocus.length).toBe(2)
    expect(copiedInFocus[0]).toContain('ws=ws-2')
    expect(copiedInFocus[0]).toContain('note=note-2-1')

    // モーダルを閉じて一覧でも矢印キー＋共有 FAB / s キーが使えること
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(
      noteCardByText(page, 'パーマリンク直開き対象の付箋'),
    ).toBeVisible()

    await page.keyboard.press('ArrowDown')
    await expect(
      page.getByRole('button', { name: 'Copy share link' }),
    ).toBeVisible()
    await page.keyboard.press('s')

    const copiedAfterList = await page.evaluate(
      () =>
        (globalThis as unknown as { __copiedLinks: string[] }).__copiedLinks,
    )
    expect(copiedAfterList.length).toBe(3)
    expect(copiedAfterList[2]).toContain('ws=ws-2')
    expect(copiedAfterList[2]).toContain('note=note-2-1')
  })

  test('存在しないIDはフォールバック・未同期時は共有ボタン無効化となる', async ({
    page,
  }) => {
    const s3Notes = {
      version: 3,
      workspace: {
        id: 'ws-pub',
        name: 'S3 公開ノート',
        icon: 'globe',
      },
      notes: [
        {
          id: 's3-note-1',
          user_id: 'owner',
          next_note_ids: [],
          content: 'S3 公開付箋 1',
          color: 'blue',
          is_pinned: false,
          created_at: '2026-12-01T00:00:00.000Z',
          updated_at: '2026-12-01T00:00:00.000Z',
          tags: [],
        },
      ],
      decks: [],
    }

    await page.addInitScript(() => {
      localStorage.setItem(
        'fragmenta_workspaces_v1',
        JSON.stringify([
          {
            id: 'ws-pub',
            name: 'S3 公開ノート',
            icon: 'globe',
            syncFilePath: 'ws-pub/notes.json',
            updatedAt: '2026-12-01T00:00:00.000Z',
            byosConfig: {
              mode: 'remote',
              provider: 's3',
              gitlabUrl: 'https://gitlab.com',
              projectId: '',
              branch: 'main',
              clientId: '',
              s3PublicUrl: 'https://pub.mock.local',
              s3Endpoint: 'https://s3.mock.local',
              s3Region: 'auto',
              s3Bucket: 'pub-bucket',
              s3AccessKeyId: 'AKIA_TEST',
              s3SecretAccessKey: 'SECRET_TEST',
              s3ForcePathStyle: true,
            },
          },
        ]),
      )
      localStorage.setItem('fragmenta_active_workspace_v1', 'ws-pub')
    })

    await page.route('https://s3.mock.local/**', async (route) => {
      const key = new URL(route.request().url()).pathname
      if (key.endsWith('/ws-pub/notes.json')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          headers: { ETag: '"etag-1"' },
          body: JSON.stringify(s3Notes),
        })
        return
      }
      await route.fulfill({ status: 404, body: 'Not Found' })
    })

    await page.goto('/?ws=ws-pub&note=missing-note-id')
    await expect(
      page.getByText('Card for the specified share link was not found'),
    ).toBeVisible()
    await expect(noteCardByText(page, 'S3 公開付箋 1')).toBeVisible()
    await expect.poll(() => new URL(page.url()).search).toBe('')

    // 3. 未同期の付箋を作成した状態では共有ボタンが無効化されること
    await createNote(page, { content: '未同期ローカル新規付箋' })
    await noteCardByText(page, '未同期ローカル新規付箋').click()
    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()
    await expect(
      focusDialog.getByRole('button', { name: 'Copy share link' }),
    ).toBeDisabled()
  })
})

test.describe('共有リンク無効時（既定 VITE_ENABLE_SHARE_LINK=false）', () => {
  test('共有ボタン非表示・sキー無効・パーマリンククエリを展開しない', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const copied: string[] = []
      ;(globalThis as unknown as { __copiedLinks: string[] }).__copiedLinks =
        copied
      try {
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: async (text: string) => {
              copied.push(text)
            },
          },
        })
      } catch {
        const nav = navigator as unknown as {
          clipboard?: { writeText: (text: string) => Promise<void> }
        }
        if (nav.clipboard) {
          nav.clipboard.writeText = async (text: string) => {
            copied.push(text)
          }
        }
      }
    })

    await page.goto('/?ws=default&note=missing-note-id')
    await expect(noteCardByText(page, 'fragmenta の基本概念')).toBeVisible()

    // パーマリンク自動展開・不在トーストが出ないこと
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect(
      page.getByText('Card for the specified share link was not found'),
    ).toBeHidden()

    // 一覧でカーソル移動しても共有ボタンが出ず、s キーも反応しないこと
    await page.keyboard.press('ArrowDown')
    await expect(
      page.getByRole('button', { name: 'Copy share link' }),
    ).toBeHidden()
    await page.keyboard.press('s')
    const copied = await page.evaluate(
      () =>
        (globalThis as unknown as { __copiedLinks: string[] }).__copiedLinks,
    )
    expect(copied).toEqual([])

    // フォーカスモーダルでも共有ボタンが非表示であること
    await page.getByRole('button', { name: 'Open focus' }).click()
    const focusDialog = page.getByRole('dialog')
    await expect(focusDialog).toBeVisible()
    await expect(
      focusDialog.getByRole('button', { name: 'Copy share link' }),
    ).toBeHidden()
  })
})
