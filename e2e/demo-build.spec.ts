import { expect, test } from '@playwright/test'
import { noteCardByText } from './helpers'

const DEMO_BASE_URL = 'http://127.0.0.1:4176'

test.describe('デモビルド固有挙動', () => {
  test('3 Workspace とサンプルデータ・DEMO バッジ・注意通知が表示され切り替えられる', async ({
    page,
  }) => {
    await page.goto(DEMO_BASE_URL)

    // デモビルド固有 UI（DEMO バッジ・注意通知トースト）が表示されること
    await expect(
      page.getByRole('button', { name: 'Demo environment notice' }),
    ).toBeVisible()
    await expect(noteCardByText(page, 'fragmenta の基本概念')).toBeVisible()

    // 3 つのサンプル Workspace を切り替えられること
    await page.getByRole('button', { name: 'Switch workspace' }).click()
    await expect(
      page.getByRole('menuitemradio', { name: /使い方・基本操作/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('menuitemradio', { name: /設定詳細・連携/ }),
    ).toBeVisible()
    await expect(
      page.getByRole('menuitemradio', { name: /日常ログ（マイクロブログ例）/ }),
    ).toBeVisible()

    await page
      .getByRole('menuitemradio', { name: /日常ログ（マイクロブログ例）/ })
      .click()
    await expect(noteCardByText(page, 'fragmenta の基本概念')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Switch workspace' }),
    ).toContainText('日常ログ（マイクロブログ例）')
    await expect(page.getByRole('article').first()).toBeVisible()
  })
})
