import { expect, test } from '@playwright/test'
import { createNote, noteCardByText } from './helpers'

// 1x1 透過 PNG バイナリ
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

const S3_CONFIG = {
  mode: 'remote' as const,
  provider: 's3' as const,
  gitlabUrl: 'https://gitlab.com',
  projectId: '',
  branch: 'main',
  clientId: '',
  s3Endpoint: 'https://s3.mock.local',
  s3Region: 'ap-northeast-1',
  s3Bucket: 'test-bucket',
  s3AccessKeyId: 'AKIA_MOCK_KEY',
  s3SecretAccessKey: 'SECRET_MOCK_KEY',
  s3ForcePathStyle: true,
  s3PublicUrl: '',
}

function createInitialWorkspaceData(
  wsId: string,
  wsName: string,
  noteId: string,
  content: string,
) {
  return {
    version: 3,
    workspace: {
      id: wsId,
      name: wsName,
      icon: 'lightbulb',
    },
    notes: [
      {
        id: noteId,
        user_id: 'byos-user',
        content,
        color: 'default',
        is_pinned: false,
        next_note_ids: [],
        tags: [],
        created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-01T00:00:00.000Z',
      },
    ],
    decks: [],
  }
}

test.describe('BYOS 同期競合・認証復旧・画像同期', () => {
  const disableAutoSync = async (page: import('@playwright/test').Page) => {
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
    const autoSyncCheckbox = settingsDialog.getByLabel('Auto sync')
    await expect(autoSyncCheckbox).toBeChecked()
    await autoSyncCheckbox.uncheck()
    await settingsDialog.getByRole('button', { name: 'Save changes' }).click()
    await expect(settingsDialog).toBeHidden()
    await wsDialog.getByRole('button', { name: 'Close' }).click()
    await expect(wsDialog).toBeHidden()
  }

  test('BYOS 同期競合でリモート優先（未同期画像 Blob 破棄）とローカル優先の収束を検証できる', async ({
    page,
  }) => {
    const s3Objects = new Map<
      string,
      { body: Buffer; contentType: string; etag: string }
    >()
    let etagCounter = 10

    const putMockObject = (
      path: string,
      data: unknown,
      contentType = 'application/json',
    ) => {
      const body =
        typeof data === 'string'
          ? Buffer.from(data, 'utf-8')
          : Buffer.isBuffer(data)
            ? data
            : Buffer.from(JSON.stringify(data), 'utf-8')
      const etag = `"etag-${etagCounter++}"`
      s3Objects.set(path, { body, contentType, etag })
      return etag
    }

    putMockObject(
      '/test-bucket/ws-byos/notes.json',
      createInitialWorkspaceData(
        'ws-byos',
        'BYOSテスト',
        'n-init',
        'BYOS 初期付箋',
      ),
    )

    let sawForceOverwritePayload = false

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
            'Content-Type': stored.contentType,
            ETag: stored.etag,
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Expose-Headers': 'ETag',
          },
          body: stored.body,
        })
        return
      }

      if (method === 'PUT') {
        const stored = s3Objects.get(key)
        const ifMatch = request.headers()['if-match']
        if (ifMatch && stored && ifMatch !== stored.etag) {
          await route.fulfill({ status: 412, body: 'Precondition Failed' })
          return
        }
        const bodyBuf = request.postDataBuffer() ?? Buffer.alloc(0)
        if (
          key.endsWith('/ws-byos/notes.json') &&
          bodyBuf.toString('utf-8').includes('ローカル優先で勝つメモ')
        ) {
          sawForceOverwritePayload = true
        }
        const nextEtag = putMockObject(
          key,
          bodyBuf,
          request.headers()['content-type'] ?? 'application/octet-stream',
        )
        await route.fulfill({
          status: 200,
          headers: {
            ETag: nextEtag,
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Expose-Headers': 'ETag',
          },
          body: '',
        })
        return
      }

      if (method === 'DELETE') {
        s3Objects.delete(key)
        await route.fulfill({ status: 204, body: '' })
        return
      }

      await route.fulfill({ status: 200, body: '' })
    })

    await page.addInitScript((cfg) => {
      if (!localStorage.getItem('__e2e_init_done')) {
        localStorage.setItem(
          'fragmenta_workspaces_v1',
          JSON.stringify([
            {
              id: 'ws-byos',
              name: 'BYOSテスト',
              icon: 'lightbulb',
              syncFilePath: 'ws-byos/notes.json',
              updatedAt: '2026-12-01T00:00:00.000Z',
              byosConfig: cfg,
            },
          ]),
        )
        localStorage.setItem('fragmenta_active_workspace_v1', 'ws-byos')
        localStorage.setItem('__e2e_init_done', '1')
      }
    }, S3_CONFIG)

    await page.goto('/')
    await expect(noteCardByText(page, 'BYOS 初期付箋')).toBeVisible({
      timeout: 10000,
    })
    await disableAutoSync(page)

    // 1. ローカルで画像付き付箋を作成（未同期状態）
    await page.getByRole('button', { name: 'New card' }).click()
    const createDialog = page.getByRole('dialog', {
      name: 'New card',
    })
    await createDialog
      .getByPlaceholder(
        'Enter body in Markdown (max 256 visible characters)...',
      )
      .fill('競合で破棄されるローカル画像メモ')
    const [imgChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      createDialog.getByRole('button', { name: /Select image/ }).click(),
    ])
    await imgChooser.setFiles({
      name: 'conflict-local.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    })
    await expect(
      createDialog.getByRole('img', { name: 'Attachment preview' }),
    ).toBeVisible()
    await createDialog.getByRole('button', { name: 'Create card' }).click()
    await expect(createDialog).toBeHidden()

    // IndexedDB fragmenta_images_v1 にローカル画像が保存されていることを確認
    const countImagesInIdb = async () =>
      page.evaluate(
        () =>
          new Promise<number>((resolve, reject) => {
            const idb = (
              globalThis as unknown as {
                indexedDB: {
                  open: (
                    name: string,
                    version: number,
                  ) => {
                    onsuccess: (() => void) | null
                    onerror: (() => void) | null
                    error: unknown
                    result: {
                      objectStoreNames: { contains: (name: string) => boolean }
                      close: () => void
                      transaction: (
                        store: string,
                        mode: string,
                      ) => {
                        objectStore: (store: string) => {
                          count: () => {
                            onsuccess: (() => void) | null
                            onerror: (() => void) | null
                            error: unknown
                            result: number
                          }
                        }
                      }
                    }
                  }
                }
              }
            ).indexedDB
            const req = idb.open('fragmenta_images_v1', 1)
            req.onsuccess = () => {
              const db = req.result
              if (!db.objectStoreNames.contains('images')) {
                db.close()
                resolve(0)
                return
              }
              const tx = db.transaction('images', 'readonly')
              const countReq = tx.objectStore('images').count()
              countReq.onsuccess = () => {
                db.close()
                resolve(countReq.result)
              }
              countReq.onerror = () => {
                db.close()
                reject(countReq.error)
              }
            }
            req.onerror = () => reject(req.error)
          }),
      )
    expect(await countImagesInIdb()).toBe(1)

    // 2. リモート側が別端末で更新された状態を作る
    putMockObject(
      '/test-bucket/ws-byos/notes.json',
      createInitialWorkspaceData(
        'ws-byos',
        'BYOSテスト',
        'n-remote-win',
        'リモート更新メモ',
      ),
    )

    // 未同期変更がある状態では pending-sync 通知が入るため Notifications は enabled であること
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
    await actionMenuBtn.click()
    await expect(actionMenu.getByRole('button').nth(1)).toHaveText(
      'Notifications',
    )
    await expect(notificationsItem).toBeEnabled()
    await notificationsItem.click()
    await expect(actionMenu).toBeHidden()
    await expect(notificationList).toBeVisible()

    // 通知一覧内の Save to remote で同期実行 → パネルが閉じ、競合通知が登録される
    await notificationList
      .getByRole('button', { name: 'Save to remote' })
      .click()
    await expect(notificationList).toBeHidden()

    await actionMenuBtn.click()
    await expect(notificationsItem).toBeEnabled()
    await notificationsItem.click()
    await expect(actionMenu).toBeHidden()
    await expect(notificationList).toBeVisible()

    const acceptRemoteBtn = notificationList.getByRole('button', {
      name: 'Discard local',
    })
    await expect(acceptRemoteBtn).toBeVisible()

    // 3. リモート優先を選択 → パネル閉鎖・リモートメモ表示・ローカル画像 Blob 破棄
    await acceptRemoteBtn.click()
    await expect(notificationList).toBeHidden()
    await expect(noteCardByText(page, 'リモート更新メモ')).toBeVisible()
    await expect(
      noteCardByText(page, '競合で破棄されるローカル画像メモ'),
    ).toHaveCount(0)
    await expect.poll(countImagesInIdb).toBe(0)

    // 同期完了後（通知 0 件時）は右上メニューの Notifications が disabled であること
    await actionMenuBtn.click()
    await expect(notificationsItem).toBeDisabled()
    await page.keyboard.press('Escape')

    // 4. 再度ローカルで変更し、リモート更新後にローカル優先で上書き収束
    await createNote(page, { content: 'ローカル優先で勝つメモ' })
    putMockObject(
      '/test-bucket/ws-byos/notes.json',
      createInitialWorkspaceData(
        'ws-byos',
        'BYOSテスト',
        'n-remote-lose',
        '上書きされるリモートメモ',
      ),
    )

    await actionMenuBtn.click()
    await expect(notificationsItem).toBeEnabled()
    await notificationsItem.click()
    await notificationList
      .getByRole('button', { name: 'Save to remote' })
      .click()
    await expect(notificationList).toBeHidden()

    await actionMenuBtn.click()
    await expect(notificationsItem).toBeEnabled()
    await notificationsItem.click()
    const overwriteBtn = notificationList.getByRole('button', {
      name: 'Save to remote',
    })
    await expect(overwriteBtn).toBeVisible()
    await overwriteBtn.click()
    await expect(notificationList).toBeHidden()

    await expect(noteCardByText(page, 'ローカル優先で勝つメモ')).toBeVisible()
    await expect.poll(() => sawForceOverwritePayload).toBe(true)
  })

  test('OAuth トークン失効（401）時も未同期変更を保持し、PKCE コールバック復帰後に再同期できる', async ({
    page,
  }) => {
    const gitlabConfig = {
      mode: 'remote' as const,
      provider: 'gitlab' as const,
      gitlabUrl: 'https://gitlab.mock.local',
      projectId: 'user/notes',
      branch: 'main',
      clientId: 'mock-client-id',
      s3Endpoint: '',
      s3Region: 'auto',
      s3Bucket: '',
      s3AccessKeyId: '',
      s3SecretAccessKey: '',
      s3ForcePathStyle: true,
      s3PublicUrl: '',
    }

    let tokenExpired = false
    let commitTokenHeader: string | undefined
    let commitIdCounter = 2
    let currentWsData: unknown = createInitialWorkspaceData(
      'ws-gl',
      'GitLabテスト',
      'n-gl-1',
      'GitLab 初期メモ',
    )

    await page.route('https://gitlab.mock.local/oauth/token', async (route) => {
      const bodyText = route.request().postData() ?? ''
      const params = new URLSearchParams(bodyText)
      expect(params.get('grant_type')).toBe('authorization_code')
      expect(params.get('code')).toBe('mock-auth-code')
      expect(params.get('code_verifier')).toBe('verifier-1')

      tokenExpired = false
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          access_token: 'recovered-token-2',
          refresh_token: 'refresh-token-2',
          token_type: 'Bearer',
          expires_in: 7200,
        }),
      })
    })

    await page.route('https://gitlab.mock.local/api/v4/**', async (route) => {
      const request = route.request()
      const url = request.url()
      const method = request.method().toUpperCase()
      const authHeader = request.headers()['authorization']

      if (tokenExpired) {
        await route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ message: '401 Unauthorized' }),
        })
        return
      }

      if (
        url.includes('/projects/user%2Fnotes') &&
        !url.includes('/repository/')
      ) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ id: 1, path_with_namespace: 'user/notes' }),
        })
        return
      }

      if (
        method === 'GET' &&
        url.includes('ws-gl') &&
        url.includes('notes.json')
      ) {
        const base64 = Buffer.from(
          JSON.stringify(currentWsData),
          'utf-8',
        ).toString('base64')
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            content: base64,
            encoding: 'base64',
            commit_id: `commit-notes-${commitIdCounter}`,
          }),
        })
        return
      }

      if (method === 'POST' && url.includes('/repository/commits')) {
        commitTokenHeader = authHeader
        const payload = JSON.parse(request.postData() ?? '{}') as {
          actions?: Array<{
            file_path: string
            content?: string
            encoding?: string
          }>
        }
        const dataAction = payload.actions?.find((a) =>
          a.file_path.endsWith('ws-gl/notes.json'),
        )
        if (dataAction?.content) {
          const decoded =
            dataAction.encoding === 'base64'
              ? Buffer.from(dataAction.content, 'base64').toString('utf-8')
              : dataAction.content
          currentWsData = JSON.parse(decoded)
        }
        commitIdCounter += 1
        await route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ id: `commit-notes-${commitIdCounter}` }),
        })
        return
      }

      await route.fulfill({ status: 404, body: 'Not Found' })
    })

    await page.addInitScript((cfg) => {
      if (!localStorage.getItem('__e2e_oauth_init_done')) {
        localStorage.setItem(
          'fragmenta_workspaces_v1',
          JSON.stringify([
            {
              id: 'ws-gl',
              name: 'GitLabテスト',
              icon: 'lightbulb',
              syncFilePath: 'ws-gl/notes.json',
              updatedAt: '2026-12-01T00:00:00.000Z',
              byosConfig: cfg,
            },
          ]),
        )
        localStorage.setItem('fragmenta_active_workspace_v1', 'ws-gl')
        localStorage.setItem(
          'fragmenta_byos_oauth_tokens_v1',
          JSON.stringify({
            'gitlab:https://gitlab.mock.local:mock-client-id': {
              access_token: 'initial-token-1',
              token_type: 'Bearer',
              expires_at: Date.now() + 3600_000,
            },
          }),
        )
        localStorage.setItem('__e2e_oauth_init_done', '1')
      }
    }, gitlabConfig)

    await page.goto('/')
    await expect(noteCardByText(page, 'GitLab 初期メモ')).toBeVisible({
      timeout: 10000,
    })

    // 1. ローカルで未同期メモを作成
    const pendingNote = '401 失効中も保持されるメモ'
    await createNote(page, { content: pendingNote })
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
    await actionMenuBtn.click()
    await expect(notificationsItem).toBeEnabled()
    await notificationsItem.click()
    await expect(notificationList).toBeVisible()
    const syncButton = notificationList.getByRole('button', {
      name: 'Save to remote',
    })
    await expect(syncButton).toBeVisible()

    // 2. 401 トークン失効を発生させて同期を試みる
    tokenExpired = true
    await syncButton.click()
    await expect(notificationList).toBeHidden()
    await expect(page.getByRole('alert').first()).toBeVisible()

    // 未同期変更が消えずにローカルに保持されていること
    await expect(noteCardByText(page, pendingNote)).toBeVisible()

    // 3. PKCE コールバック URL へ復帰（state 検証＋トークン交換）
    await page.evaluate(() => {
      const origin = (globalThis as unknown as { location: { origin: string } })
        .location.origin
      sessionStorage.setItem(
        'fragmenta_byos_pkce_pending_v1',
        JSON.stringify({
          state: 'pkce-state-1',
          codeVerifier: 'verifier-1',
          redirectUri: `${origin}/`,
          workspaceId: 'ws-gl',
        }),
      )
    })

    await page.goto('/?code=mock-auth-code&state=pkce-state-1')
    await expect(noteCardByText(page, pendingNote)).toBeVisible({
      timeout: 10000,
    })
    // URL から code / state が除去されていること
    expect(page.url()).not.toContain('code=')
    expect(page.url()).not.toContain('state=')

    // 4. 再認証後に未同期変更をそのまま同期完了できること
    await actionMenuBtn.click()
    await expect(notificationsItem).toBeEnabled()
    await notificationsItem.click()
    await expect(notificationList).toBeVisible()
    await notificationList
      .getByRole('button', { name: 'Save to remote' })
      .click()
    await expect(notificationList).toBeHidden()
    await expect.poll(() => commitTokenHeader).toBe('Bearer recovered-token-2')
  })

  test('画像添付を含むデータの BYOS 同期と再読込後のリモート画像取得・描画を検証できる', async ({
    page,
  }) => {
    const s3Objects = new Map<
      string,
      { body: Buffer; contentType: string; etag: string }
    >()
    let etagCounter = 1
    let uploadedImageKey: string | null = null

    const putMockObject = (
      path: string,
      data: unknown,
      contentType = 'application/json',
    ) => {
      const body =
        typeof data === 'string'
          ? Buffer.from(data, 'utf-8')
          : Buffer.isBuffer(data)
            ? data
            : Buffer.from(JSON.stringify(data), 'utf-8')
      const etag = `"etag-${etagCounter++}"`
      s3Objects.set(path, { body, contentType, etag })
      return etag
    }

    putMockObject(
      '/test-bucket/ws-img-sync/notes.json',
      createInitialWorkspaceData(
        'ws-img-sync',
        '画像同期テスト',
        'n-img-init',
        '画像同期初期付箋',
      ),
    )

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
            'Content-Type': stored.contentType,
            ETag: stored.etag,
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Expose-Headers': 'ETag',
          },
          body: stored.body,
        })
        return
      }

      if (method === 'PUT') {
        const bodyBuf = request.postDataBuffer() ?? Buffer.alloc(0)
        if (key.includes('/ws-img-sync/images/') && key.endsWith('.webp')) {
          uploadedImageKey = key
        }
        const nextEtag = putMockObject(
          key,
          bodyBuf,
          request.headers()['content-type'] ?? 'application/octet-stream',
        )
        await route.fulfill({
          status: 200,
          headers: {
            ETag: nextEtag,
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Expose-Headers': 'ETag',
          },
          body: '',
        })
        return
      }

      await route.fulfill({ status: 200, body: '' })
    })

    await page.addInitScript((cfg) => {
      if (!localStorage.getItem('__e2e_img_init_done')) {
        localStorage.setItem(
          'fragmenta_workspaces_v1',
          JSON.stringify([
            {
              id: 'ws-img-sync',
              name: '画像同期テスト',
              icon: 'lightbulb',
              syncFilePath: 'ws-img-sync/notes.json',
              updatedAt: '2026-12-01T00:00:00.000Z',
              byosConfig: cfg,
            },
          ]),
        )
        localStorage.setItem('fragmenta_active_workspace_v1', 'ws-img-sync')
        localStorage.setItem('__e2e_img_init_done', '1')
      }
    }, S3_CONFIG)

    await page.goto('/')
    await expect(noteCardByText(page, '画像同期初期付箋')).toBeVisible({
      timeout: 10000,
    })
    await disableAutoSync(page)

    // 1. 画像添付付き付箋を作成して S3 へ同期
    const imgNote = 'E2E BYOS 画像同期付箋'
    await page.getByRole('button', { name: 'New card' }).click()
    const createDialog = page.getByRole('dialog', {
      name: 'New card',
    })
    await createDialog
      .getByPlaceholder(
        'Enter body in Markdown (max 256 visible characters)...',
      )
      .fill(imgNote)
    const [imgChooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      createDialog.getByRole('button', { name: /Select image/ }).click(),
    ])
    await imgChooser.setFiles({
      name: 'byos-sync.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    })
    await expect(
      createDialog.getByRole('img', { name: 'Attachment preview' }),
    ).toBeVisible()
    await createDialog.getByRole('button', { name: 'Create card' }).click()
    await expect(createDialog).toBeHidden()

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
    await actionMenuBtn.click()
    await expect(notificationsItem).toBeEnabled()
    await notificationsItem.click()
    await expect(notificationList).toBeVisible()
    await notificationList
      .getByRole('button', { name: 'Save to remote' })
      .click()
    await expect(notificationList).toBeHidden()
    await expect.poll(() => uploadedImageKey).not.toBeNull()

    // 2. ローカルの画像キャッシュをクリアしてリロードし、S3 から画像を取得して描画できること
    await page.evaluate(
      () =>
        new Promise<void>((resolve, reject) => {
          const idb = (
            globalThis as unknown as {
              indexedDB: {
                open: (
                  name: string,
                  version: number,
                ) => {
                  onsuccess: (() => void) | null
                  onerror: (() => void) | null
                  error: unknown
                  result: {
                    objectStoreNames: { contains: (name: string) => boolean }
                    close: () => void
                    transaction: (
                      store: string,
                      mode: string,
                    ) => {
                      objectStore: (store: string) => { clear: () => void }
                      oncomplete: (() => void) | null
                      onerror: (() => void) | null
                      error: unknown
                    }
                  }
                }
              }
            }
          ).indexedDB
          const req = idb.open('fragmenta_images_v1', 1)
          req.onsuccess = () => {
            const db = req.result
            if (!db.objectStoreNames.contains('images')) {
              db.close()
              resolve()
              return
            }
            const tx = db.transaction('images', 'readwrite')
            tx.objectStore('images').clear()
            tx.oncomplete = () => {
              db.close()
              resolve()
            }
            tx.onerror = () => {
              db.close()
              reject(tx.error)
            }
          }
          req.onerror = () => reject(req.error)
        }),
    )

    await page.reload()
    const card = noteCardByText(page, imgNote)
    const expandBtn = card.getByRole('button', {
      name: 'Expand attached image',
    })
    await expect(expandBtn).toBeVisible({ timeout: 10000 })
    await expandBtn.click()

    const lightboxImg = page.getByRole('img', { name: 'Expanded attachment' })
    await expect(lightboxImg).toBeVisible()
    await expect
      .poll(() =>
        lightboxImg.evaluate(
          (el) => (el as unknown as { naturalWidth: number }).naturalWidth,
        ),
      )
      .toBeGreaterThan(0)
  })
})
