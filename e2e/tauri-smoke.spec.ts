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
      .poll(() => mock.listenedEvents.includes('fragmenta://menu-action'))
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
      .poll(() => mock.listenedEvents.includes('fragmenta://menu-action'))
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

  test('フォント設定モーダルでタブ切替・検索高さ固定・0件ARIA・仮プレビュー非発火・確定保存・閉鎖破棄が動作する', async ({
    page,
  }) => {
    const manyFonts = Array.from(
      { length: 24 },
      (_, i) => `Custom Font ${String(i + 1).padStart(2, '0')}`,
    )
    const fontFamilies = [
      'Arial',
      ...manyFonts,
      'Inter',
      'JetBrains Mono',
      'Zed Mono',
    ]
    let listCallCount = 0

    const mock = await installTauriMock(page, {
      customHandlers: {
        fonts_list_families: () => {
          listCallCount += 1
          return fontFamilies
        },
      },
    })
    await gotoTauriApp(page)

    await expect
      .poll(() => mock.listenedEvents.includes('fragmenta://menu-action'))
      .toBe(true)

    // 1. 起動と二重モーダル抑止
    await mock.emitEvent('fragmenta://menu-action', 'font-settings')
    const dialog = page.getByRole('dialog', { name: 'Font settings' })
    await expect(dialog).toBeVisible()
    await expect.poll(() => listCallCount).toBe(1)

    // 表示中に別の OS メニューイベントを送っても二重モーダルを開かない
    await mock.emitEvent('fragmenta://menu-action', 'about')
    await expect(page.getByRole('dialog', { name: 'About' })).toBeHidden()
    await expect(page.getByRole('dialog')).toHaveCount(1)

    const searchInput = dialog.getByRole('combobox', { name: 'Search UI font' })
    await expect(searchInput).toBeFocused()
    await expect(dialog.getByRole('option', { name: 'Zed Mono' })).toBeVisible()

    // 2. 検索絞り込みでモーダル縦幅が変化しないこと & 0 件時の ARIA と no-op
    const initialBox = await dialog.boundingBox()
    expect(initialBox).not.toBeNull()

    await searchInput.fill('zzzz-not-found')
    await expect(dialog.getByText('No matching fonts')).toBeVisible()
    await expect(searchInput).toHaveAttribute('aria-expanded', 'false')
    expect(await searchInput.getAttribute('aria-controls')).toBeNull()
    expect(await searchInput.getAttribute('aria-activedescendant')).toBeNull()

    const emptyBox = await dialog.boundingBox()
    expect(emptyBox?.height).toBeCloseTo(initialBox!.height, 0)

    await searchInput.press('ArrowDown')
    await searchInput.press('ArrowUp')
    await searchInput.press('Enter')
    await expect(dialog).toBeVisible()

    // 3. 検索復帰と仮プレビュー（本体 CSS 変数と state.json は不変）
    await searchInput.fill('')
    const filteredBox = await dialog.boundingBox()
    expect(filteredBox?.height).toBeCloseTo(initialBox!.height, 0)
    await expect(searchInput).toHaveAttribute('aria-expanded', 'true')

    const initialStateKv = mock.getKv().state
    await searchInput.press('ArrowDown') // Arial
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.documentElement.style.getPropertyValue('--app-font-preview'),
        ),
      )
      .toBe("'Arial', var(--app-font-ui-default)")
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-ui'),
      ),
    ).toBe('')
    expect(mock.getKv().state).toBe(initialStateKv)

    // ホバーでの仮プレビュー更新（本体不変）
    await dialog.getByRole('option', { name: 'Custom Font 01' }).hover()
    await expect
      .poll(() =>
        page.evaluate(() =>
          document.documentElement.style.getPropertyValue('--app-font-preview'),
        ),
      )
      .toBe("'Custom Font 01', var(--app-font-ui-default)")
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-ui'),
      ),
    ).toBe('')
    expect(mock.getKv().state).toBe(initialStateKv)

    // 4. Enter 確定で即時反映・保存（モーダルは閉じない・クエリ維持）
    await searchInput.fill('Inter')
    await searchInput.press('Enter')
    await expect(dialog).toBeVisible()
    await expect(searchInput).toHaveValue('Inter')
    await expect(dialog.getByRole('option', { name: 'Inter' })).toHaveAttribute(
      'aria-selected',
      'true',
    )
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-ui'),
      ),
    ).toBe("'Inter', var(--app-font-ui-default)")
    await expect
      .poll(() => {
        const parsed = JSON.parse(mock.getKv().state) as {
          extraKeys?: Record<string, string>
        }
        return parsed.extraKeys?.fragmenta_display_fonts_v1
      })
      .toBe(JSON.stringify({ ui: 'Inter', body: null, mono: null }))

    // 5. タブ切替（ロービング tabindex・← / → ループ・Tab で検索欄移動・クエリリセット）
    const uiTab = dialog.getByRole('tab', { name: 'UI font' })
    const bodyTab = dialog.getByRole('tab', { name: 'Card body font' })
    const monoTab = dialog.getByRole('tab', { name: 'Monospace font' })

    await expect(uiTab).toHaveAttribute('tabindex', '0')
    await expect(bodyTab).toHaveAttribute('tabindex', '-1')
    await expect(monoTab).toHaveAttribute('tabindex', '-1')

    await uiTab.click()
    await expect(uiTab).toBeFocused()
    await page.keyboard.press('ArrowLeft')
    await expect(monoTab).toBeFocused()
    await expect(monoTab).toHaveAttribute('aria-selected', 'true')
    await expect(monoTab).toHaveAttribute('tabindex', '0')
    await expect(uiTab).toHaveAttribute('tabindex', '-1')

    const monoSearch = dialog.getByRole('combobox', {
      name: 'Search Monospace font',
    })
    await expect(monoSearch).toHaveValue('')
    await page.keyboard.press('Tab')
    await expect(monoSearch).toBeFocused()

    // 6. クリック確定（Zed Mono）と再タブ切替時のスクロール追従
    await dialog.getByRole('option', { name: 'Zed Mono' }).click()
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-mono'),
      ),
    ).toBe("'Zed Mono', var(--app-font-mono-default)")

    await uiTab.click()
    await monoTab.click()
    const zedOption = dialog.getByRole('option', { name: 'Zed Mono' })
    await expect(zedOption).toHaveAttribute('aria-selected', 'true')
    await expect(zedOption).toBeInViewport()

    // 7. System default によるリセット
    await uiTab.click()
    await dialog.getByRole('option', { name: 'System default' }).click()
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-ui'),
      ),
    ).toBe('')

    // 8. Esc 閉鎖で --app-font-preview 破棄・メイン領域へフォーカス復帰
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-preview'),
      ),
    ).toBe('')
    expect(
      await page.evaluate(() => document.activeElement?.tagName ?? null),
    ).not.toBe('BODY')

    // 9. 再オープンで IPC が再取得されること（非キャッシュ）& Close ボタン閉鎖
    await mock.emitEvent('fragmenta://menu-action', 'font-settings')
    await expect(dialog).toBeVisible()
    await expect.poll(() => listCallCount).toBe(2)
    await dialog.getByRole('button', { name: 'Close' }).click()
    await expect(dialog).toBeHidden()

    // 10. 背景クリック閉鎖
    await mock.emitEvent('fragmenta://menu-action', 'font-settings')
    await expect(dialog).toBeVisible()
    await expect.poll(() => listCallCount).toBe(3)
    await page.mouse.click(10, 10)
    await expect(dialog).toBeHidden()
  })

  test('フォント設定の取得失敗時にカスタム設定ありの場合は 2 択確認ダイアログを表示し、Cancel で維持・Reset で初期化できる', async ({
    page,
  }) => {
    const mock = await installTauriMock(page, {
      initialKv: {
        settings: JSON.stringify({
          schemaVersion: 1,
          theme: 'light',
          locale: 'ja',
          workspaces: [],
        }),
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
      customHandlers: {
        fonts_list_families: () =>
          Promise.reject(new Error('fontdb scan failed')),
      },
    })
    await gotoTauriApp(page)

    await expect
      .poll(() => mock.listenedEvents.includes('fragmenta://menu-action'))
      .toBe(true)

    await mock.emitEvent('fragmenta://menu-action', 'font-settings')
    const confirmDialog = page.getByRole('dialog', { name: 'Confirm' })
    await expect(confirmDialog).toBeVisible()
    await expect(
      confirmDialog.getByRole('heading', {
        name: 'Failed to load system fonts',
      }),
    ).toBeVisible()
    await expect(confirmDialog).toContainText(
      'システムフォント一覧を取得できませんでした。',
    )
    await expect(
      page.getByRole('dialog', { name: 'Font settings' }),
    ).toBeHidden()
    await expect(page.getByRole('alert')).toHaveCount(0)

    // Cancel で現在のフォント設定を維持する
    await confirmDialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(confirmDialog).toBeHidden()
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-ui'),
      ),
    ).toContain('Inter')
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-mono'),
      ),
    ).toContain('JetBrains Mono')

    // 再度失敗 → Reset to System default で全スロットの CSS 変数がクリアされる
    await mock.emitEvent('fragmenta://menu-action', 'font-settings')
    await expect(confirmDialog).toBeVisible()
    await confirmDialog
      .getByRole('button', { name: 'Reset to System default' })
      .click()
    await expect(confirmDialog).toBeHidden()
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-ui'),
      ),
    ).toBe('')
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-body'),
      ),
    ).toBe('')
    expect(
      await page.evaluate(() =>
        document.documentElement.style.getPropertyValue('--app-font-mono'),
      ),
    ).toBe('')
  })

  test('フォント設定の取得失敗時に全スロット System default の場合はエラー通知のみ表示し、再成功時にクリアされる', async ({
    page,
  }) => {
    let shouldFail = true
    const mock = await installTauriMock(page, {
      initialKv: {
        settings: JSON.stringify({
          schemaVersion: 1,
          theme: 'light',
          locale: 'en',
          workspaces: [],
        }),
      },
      customHandlers: {
        fonts_list_families: () =>
          shouldFail
            ? Promise.reject(new Error('fontdb scan failed'))
            : Promise.resolve(['Arial', 'Inter']),
      },
    })
    await page.goto('http://127.0.0.1:4177')
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toBeVisible()
    await expect
      .poll(() => mock.listenedEvents.includes('fragmenta://menu-action'))
      .toBe(true)

    await mock.emitEvent('fragmenta://menu-action', 'font-settings')
    await expect(
      page.getByRole('dialog', { name: 'Font settings' }),
    ).toBeHidden()
    await expect(page.getByRole('dialog', { name: 'Confirm' })).toBeHidden()

    const alertToast = page.getByRole('alert')
    await expect(alertToast).toBeVisible()
    await expect(alertToast).toContainText('Failed to load system fonts.')

    // トーストを閉じ、通知一覧に常駐エラーが登録されていることを確認
    await alertToast.getByRole('button', { name: 'Close notification' }).click()
    await expect(alertToast).toHaveCount(0)
    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await page.getByRole('button', { name: 'Notifications' }).click()
    const notifDialog = page.getByRole('dialog', { name: 'Notification list' })
    await expect(notifDialog).toContainText('Failed to load system fonts.')
    await page.keyboard.press('Escape')
    await expect(notifDialog).toBeHidden()

    // 再取得が成功すると通知がクリアされ、モーダルが開く
    shouldFail = false
    await mock.emitEvent('fragmenta://menu-action', 'font-settings')
    const dialog = page.getByRole('dialog', { name: 'Font settings' })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('option', { name: 'Inter' })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()

    await page.getByRole('button', { name: 'Display and actions menu' }).click()
    await expect(
      page.getByRole('button', { name: 'Notifications' }),
    ).toBeDisabled()
  })

  test('フォント設定の取得中は二重要求を抑止し、成功時のみ取得済み一覧でモーダルをマウントする', async ({
    page,
  }) => {
    const resolvers: Array<(fonts: string[]) => void> = []
    const mock = await installTauriMock(page, {
      initialKv: {
        state: JSON.stringify({
          schemaVersion: 1,
          extraKeys: {
            fragmenta_display_fonts_v1: JSON.stringify({
              ui: 'Target Font',
              body: null,
              mono: null,
            }),
          },
        }),
      },
      customHandlers: {
        fonts_list_families: () =>
          new Promise<string[]>((resolve) => {
            resolvers.push(resolve)
          }),
      },
    })
    await page.goto('http://127.0.0.1:4177')
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toBeVisible()
    await expect
      .poll(() => mock.listenedEvents.includes('fragmenta://menu-action'))
      .toBe(true)

    const dialog = page.getByRole('dialog', { name: 'Font settings' })

    // 取得中に連続要求しても IPC 呼び出しは 1 回に抑止され、解決前はモーダルが出ない
    await mock.emitEvent('fragmenta://menu-action', 'font-settings')
    await mock.emitEvent('fragmenta://menu-action', 'font-settings')
    await expect.poll(() => resolvers.length).toBe(1)
    await expect(dialog).toBeHidden()

    // 解決後に取得済み一覧と現在設定値（Target Font）ハイライト同期でマウントされる
    resolvers[0](['Arial', 'Inter', 'Target Font'])
    await expect(dialog).toBeVisible()
    await expect(
      dialog.getByRole('option', { name: 'Target Font' }),
    ).toHaveAttribute('data-active', 'true')
  })
})
