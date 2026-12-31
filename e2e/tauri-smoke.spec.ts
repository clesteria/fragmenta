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

  test('フォーカス復帰時の settings.json 外部変更で競合ダイアログの英語固定ボタンが表示され Use file が反映される', async ({
    page,
  }) => {
    const initialSettings = {
      schemaVersion: 1,
      theme: 'light',
      locale: 'ja',
      workspaces: [
        {
          id: 'ws_remote',
          name: 'Before External Edit',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/repo',
            branch: 'main',
          },
        },
      ],
    }
    const mock = await installTauriMock(page, {
      initialKv: {
        settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
        state: JSON.stringify({
          schemaVersion: 1,
          activeWorkspaceId: 'ws_remote',
        }),
      },
    })
    await page.goto('http://127.0.0.1:4177')
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toBeVisible()

    mock.setSettings(
      `${JSON.stringify(
        {
          ...initialSettings,
          workspaces: [
            {
              ...initialSettings.workspaces[0],
              name: 'After External Edit',
            },
          ],
        },
        null,
        2,
      )}\n`,
    )
    await page.evaluate(() => {
      window.dispatchEvent(new Event('focus'))
    })

    const dialog = page.getByRole('dialog', { name: 'Settings conflict' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Use file' })).toBeVisible()
    await expect(dialog.getByRole('button', { name: 'Keep app' })).toBeVisible()

    await dialog.getByRole('button', { name: 'Use file' }).click()
    await expect(dialog).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toContainText('After External Edit')
  })

  test('起動時破損 settings.json の永続通知が正常 JSON への修正・フォーカス復帰で自動解除される', async ({
    page,
  }) => {
    const mock = await installTauriMock(page, {
      initialKv: {
        settings: '{ broken json',
      },
    })
    await gotoTauriApp(page)

    // 通知メニューに破損通知が入っていること
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await page.getByRole('button', { name: /Notifications/ }).click()
    const notificationDialog = page.getByRole('dialog', {
      name: 'Notification list',
    })
    await expect(notificationDialog.getByText(/settings\.json/)).toBeVisible()

    mock.setSettings(
      `${JSON.stringify(
        {
          schemaVersion: 1,
          theme: 'dark',
          locale: 'en',
          workspaces: [],
        },
        null,
        2,
      )}\n`,
    )
    await page.evaluate(() => {
      window.dispatchEvent(new Event('focus'))
    })

    await expect(notificationDialog.getByText(/settings\.json/)).toBeHidden()
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.documentElement.getAttribute('data-theme'),
        ),
      )
      .toBe('dark')
  })

  test('フォーカス復帰時の競合ダイアログで Keep app と Cancel が正しく動作する', async ({
    page,
  }) => {
    const initialSettings = {
      schemaVersion: 1,
      theme: 'light',
      locale: 'en',
      workspaces: [
        {
          id: 'ws_remote',
          name: 'App Workspace Name',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/repo',
            branch: 'main',
          },
        },
      ],
    }
    const mock = await installTauriMock(page, {
      initialKv: {
        settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
        state: JSON.stringify({
          schemaVersion: 1,
          activeWorkspaceId: 'ws_remote',
        }),
      },
    })
    await page.goto('http://127.0.0.1:4177')
    const switchBtn = page.getByRole('button', { name: 'Switch workspace' })
    await expect(switchBtn).toContainText('App Workspace Name')

    // 1. Cancel を選択するとアプリ側・ディスク側のどちらも上書きされない
    mock.setSettings(
      `${JSON.stringify(
        {
          ...initialSettings,
          workspaces: [
            {
              ...initialSettings.workspaces[0],
              name: 'External Workspace Name',
            },
          ],
        },
        null,
        2,
      )}\n`,
    )
    await page.evaluate(() => {
      window.dispatchEvent(new Event('focus'))
    })

    const dialog = page.getByRole('dialog', { name: 'Settings conflict' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()
    await expect(switchBtn).toContainText('App Workspace Name')
    expect(mock.getKv().settings).toContain('External Workspace Name')

    // 2. 再度フォーカス復帰で Keep app を選択するとアプリ側の定義でディスクが上書きされる
    await page.evaluate(() => {
      window.dispatchEvent(new Event('focus'))
    })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Keep app' }).click()
    await expect(dialog).toBeHidden()
    await expect(switchBtn).toContainText('App Workspace Name')
    await expect
      .poll(() => mock.getKv().settings)
      .toContain('App Workspace Name')
  })

  test('外部で preferences のみ変更した場合はダイアログを出さず UI へ即時反映される', async ({
    page,
  }) => {
    const initialSettings = {
      schemaVersion: 1,
      theme: 'light',
      locale: 'en',
      workspaces: [
        {
          id: 'ws_remote',
          name: 'Prefs Remote',
          byosConfig: {
            mode: 'remote',
            provider: 'gitlab',
            gitlabUrl: 'https://gitlab.com',
            projectId: 'org/repo',
            branch: 'main',
          },
          preferences: {
            bundleChains: true,
            layoutMode: 'masonry',
          },
        },
      ],
    }
    const mock = await installTauriMock(page, {
      initialKv: {
        settings: `${JSON.stringify(initialSettings, null, 2)}\n`,
        state: JSON.stringify({
          schemaVersion: 1,
          activeWorkspaceId: 'ws_remote',
        }),
      },
    })
    await page.goto('http://127.0.0.1:4177')
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toBeVisible()

    // 初期状態（bundleChains: true, layoutMode: grid）
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    const bundleSwitch = page.getByRole('switch', {
      name: 'Bundle chained cards',
    })
    await expect(bundleSwitch).toHaveAttribute('aria-checked', 'true')
    await expect(
      page.getByRole('button', { name: 'Grid layout' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await page.keyboard.press('Escape')

    // 外部で preferences のみ変更
    mock.setSettings(
      `${JSON.stringify(
        {
          ...initialSettings,
          workspaces: [
            {
              ...initialSettings.workspaces[0],
              preferences: {
                bundleChains: false,
                layoutMode: 'single',
              },
            },
          ],
        },
        null,
        2,
      )}\n`,
    )
    await page.evaluate(() => {
      window.dispatchEvent(new Event('focus'))
    })

    // 競合ダイアログは出ないこと
    await expect(
      page.getByRole('dialog', { name: 'Settings conflict' }),
    ).toBeHidden()

    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await expect(
      page.getByRole('switch', { name: 'Bundle chained cards' }),
    ).toHaveAttribute('aria-checked', 'false')
    await expect(
      page.getByRole('button', { name: 'List layout' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('OS メニューイベント fragmenta://menu-action の about 受信で AboutModal が開く', async ({
    page,
  }) => {
    const mock = await installTauriMock(page)
    await gotoTauriApp(page)

    await expect
      .poll(() => mock.invokedCommands.includes('plugin:event|listen'))
      .toBe(true)

    await mock.emitEvent('fragmenta://menu-action', 'about')
    const aboutDialog = page.getByRole('dialog', { name: 'About' })
    await expect(aboutDialog).toBeVisible()
    await aboutDialog.getByRole('button', { name: 'Close' }).click()
    await expect(aboutDialog).toBeHidden()
  })

  test('OS メニュー zoom-in で window_set_zoom と state.json 保存が行われリロード後に復元される', async ({
    page,
  }) => {
    const zoomCalls: number[] = []
    const mock = await installTauriMock(page, {
      customHandlers: {
        window_set_zoom: (args) => {
          zoomCalls.push(Number(args?.scaleFactor))
          return undefined
        },
      },
    })
    await gotoTauriApp(page)

    await expect
      .poll(() => mock.invokedCommands.includes('plugin:event|listen'))
      .toBe(true)

    await mock.emitEvent('fragmenta://menu-action', 'zoom-in')
    await expect.poll(() => zoomCalls.includes(1.1)).toBe(true)
    await expect
      .poll(() => {
        const parsed = JSON.parse(mock.getKv().state) as {
          extraKeys?: Record<string, string>
        }
        return parsed.extraKeys?.fragmenta_tauri_zoom_v1
      })
      .toBe('1.1')

    zoomCalls.length = 0
    await page.reload()
    await expect.poll(() => zoomCalls.includes(1.1)).toBe(true)
  })

  test('起動時の mountApp() 実行開始時点で state.json の表示フォント設定がルート要素の CSS 変数へ適用済みである', async ({
    page,
  }) => {
    await installTauriMock(page, {
      initialKv: {
        state: JSON.stringify({
          schemaVersion: 1,
          extraKeys: {
            fragmenta_display_fonts_v1: JSON.stringify({
              ui: 'Inter',
              body: null,
              mono: 'JetBrains Mono',
            }),
          },
        }),
      },
    })
    await page.addInitScript(() => {
      interface FontSnapshot {
        ui: string
        body: string
        mono: string
        computedBody: string
      }
      const win = window as Window & { __fontVarsAtFirstMount?: FontSnapshot }
      const originalReplaceChildren = Element.prototype.replaceChildren
      // MutationObserver は microtask 遅延により同一同期ターン内の後続代入をすり抜けるため、
      // mountApp() 先頭の rootEl.replaceChildren() 呼び出し瞬間に同期で記録する
      Element.prototype.replaceChildren = function (
        ...nodes: (Node | string)[]
      ) {
        if (this.id === 'root' && !win.__fontVarsAtFirstMount) {
          win.__fontVarsAtFirstMount = {
            ui: document.documentElement.style.getPropertyValue(
              '--app-font-ui',
            ),
            body: document.documentElement.style.getPropertyValue(
              '--app-font-body',
            ),
            mono: document.documentElement.style.getPropertyValue(
              '--app-font-mono',
            ),
            computedBody: getComputedStyle(
              document.documentElement,
            ).getPropertyValue('--app-font-body'),
          }
        }
        return originalReplaceChildren.apply(this, nodes)
      }
    })
    await gotoTauriApp(page)

    const snapshot = await page.evaluate(() => {
      const win = window as Window & {
        __fontVarsAtFirstMount?: {
          ui: string
          body: string
          mono: string
          computedBody: string
        }
      }
      return win.__fontVarsAtFirstMount ?? null
    })

    expect(snapshot).not.toBeNull()
    expect(snapshot?.ui).toBe("'Inter', var(--app-font-ui-default)")
    expect(snapshot?.body).toBe('')
    expect(snapshot?.mono).toBe(
      "'JetBrains Mono', var(--app-font-mono-default)",
    )
    expect(snapshot?.computedBody).toContain('Inter')
  })
})
