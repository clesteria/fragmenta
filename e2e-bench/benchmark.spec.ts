import { expect, test, type CDPSession, type Page } from '@playwright/test'
import {
  collectChromiumMetrics,
  installLongTaskObserver,
  resetLongTaskBuffer,
  summarizeMedians,
  waitForTwoRafs,
  writeBenchmarkReport,
  type BenchmarkReport,
  type RunMeasurement,
} from './metrics'
import {
  buildBenchmarkDataset,
  seedBenchmarkWorkspace,
  type BenchmarkDataset,
  type DatasetScale,
} from './seed'

const SCALES: DatasetScale[] = [500, 1000, 2500]
const WARMUP_RUNS = 1
const MEASURED_RUNS = 5

/**
 * 初期表示（段階表示の初期チャンク + 表示中画像のデコード）が完了するまで待機する。
 */
async function waitForInitialRender(
  page: Page,
  targetMarker: string,
): Promise<number> {
  await page.waitForFunction(
    (marker) => {
      const articles = document.querySelectorAll('article')
      if (articles.length < 20) return false
      const hasTarget = Array.from(articles).some((el) =>
        el.textContent?.includes(marker),
      )
      if (!hasTarget) return false
      const imgs = Array.from(document.querySelectorAll('article img'))
      if (imgs.length === 0) return false
      return imgs.every(
        (img) =>
          (img as HTMLImageElement).complete &&
          (img as HTMLImageElement).naturalWidth > 0,
      )
    },
    targetMarker,
    { polling: 'raf', timeout: 60_000 },
  )
  await waitForTwoRafs(page)
  return await page.evaluate(() => document.querySelectorAll('article').length)
}

/**
 * フィルタ適用後、パンくずバーに対象ラベルが現れ、表示中画像とペイントが完了するまで待機する。
 */
async function waitForFilterApplied(
  page: Page,
  expectedBreadcrumbText: string,
): Promise<void> {
  await page.waitForFunction(
    (label) => {
      const bar = document.querySelector('[aria-label="Active filters"]')
      if (!bar || !bar.textContent?.includes(label)) return false
      const articles = document.querySelectorAll('article')
      if (articles.length === 0) return false
      const imgs = Array.from(document.querySelectorAll('article img'))
      return imgs.every(
        (img) =>
          (img as HTMLImageElement).complete &&
          (img as HTMLImageElement).naturalWidth > 0,
      )
    },
    expectedBreadcrumbText,
    { polling: 'raf', timeout: 30_000 },
  )
  await waitForTwoRafs(page)
}

/**
 * フィルタ解除後、パンくずバーが消滅し、初期チャンクと対象ノートが再描画されペイントが完了するまで待機する。
 */
async function waitForFilterCleared(
  page: Page,
  targetMarker: string,
): Promise<void> {
  await page.waitForFunction(
    (marker) => {
      const bar = document.querySelector('[aria-label="Active filters"]')
      if (bar) return false
      const articles = document.querySelectorAll('article')
      if (articles.length < 20) return false
      const hasTarget = Array.from(articles).some((el) =>
        el.textContent?.includes(marker),
      )
      if (!hasTarget) return false
      const imgs = Array.from(document.querySelectorAll('article img'))
      return imgs.every(
        (img) =>
          (img as HTMLImageElement).complete &&
          (img as HTMLImageElement).naturalWidth > 0,
      )
    },
    targetMarker,
    { polling: 'raf', timeout: 30_000 },
  )
  await waitForTwoRafs(page)
}

async function runSingleIteration(
  page: Page,
  dataset: BenchmarkDataset,
  isBlink: boolean,
  cdp: CDPSession | null,
  iterationIndex: number,
): Promise<RunMeasurement> {
  // セットアップ（未計測）：オリジン上で localStorage と IndexedDB に固定データセットを投入
  await page.goto('/')
  await expect(page.getByRole('article').first()).toBeVisible()
  await seedBenchmarkWorkspace(page, dataset)
  await page.goto('about:blank')

  if (isBlink) {
    await resetLongTaskBuffer(page)
  }

  // シナリオ 1: 初期表示完了（初期チャンクのノート + 画像 Blob デコード・描画完了）
  const tLoadStart = performance.now()
  await page.goto('/')
  await waitForInitialRender(page, dataset.meta.targetNoteContentPrefix)
  const initialLoadMs = performance.now() - tLoadStart

  const sidebar = page.locator('aside').last()
  const highTagBtn = sidebar
    .getByRole('button', {
      name: new RegExp(`^${dataset.meta.highFreqTagName}(?!\\d)`),
    })
    .first()
  const lowTagBtn = sidebar
    .getByRole('button', {
      name: new RegExp(`^${dataset.meta.lowFreqTagName}(?!\\d)`),
    })
    .first()
  const deckBtn = sidebar
    .getByRole('button', {
      name: new RegExp(`^${dataset.meta.highFreqDeckName}`),
    })
    .first()
  const clearFilterBtn = page.getByRole('button', {
    name: 'Clear all filters',
  })

  // シナリオ 2-a: 高頻度タグフィルタ適用
  await highTagBtn.scrollIntoViewIfNeeded()
  const tHighStart = performance.now()
  await highTagBtn.click()
  await waitForFilterApplied(page, dataset.meta.highFreqTagName)
  const filterHighTagMs = performance.now() - tHighStart

  // シナリオ 2-b: 高頻度タグ解除
  const tClearHighStart = performance.now()
  await clearFilterBtn.click()
  await waitForFilterCleared(page, dataset.meta.targetNoteContentPrefix)
  const filterClearAfterHighMs = performance.now() - tClearHighStart

  // シナリオ 2-c: 低頻度タグフィルタ適用
  await lowTagBtn.scrollIntoViewIfNeeded()
  const tLowStart = performance.now()
  await lowTagBtn.click()
  await waitForFilterApplied(page, dataset.meta.lowFreqTagName)
  const filterLowTagMs = performance.now() - tLowStart

  // シナリオ 2-d: 低頻度タグ解除
  const tClearLowStart = performance.now()
  await clearFilterBtn.click()
  await waitForFilterCleared(page, dataset.meta.targetNoteContentPrefix)
  const filterClearAfterLowMs = performance.now() - tClearLowStart

  // シナリオ 2-e: デッキフィルタ適用
  await deckBtn.scrollIntoViewIfNeeded()
  const tDeckStart = performance.now()
  await deckBtn.click()
  await waitForFilterApplied(page, dataset.meta.highFreqDeckName)
  const filterDeckMs = performance.now() - tDeckStart

  // シナリオ 2-f: デッキ解除
  const tClearDeckStart = performance.now()
  await clearFilterBtn.click()
  await waitForFilterCleared(page, dataset.meta.targetNoteContentPrefix)
  const filterClearAfterDeckMs = performance.now() - tClearDeckStart

  // シナリオ 3: 1件編集 + ピン留め反映の DOM 反映時間
  const targetCard = page
    .getByRole('article')
    .filter({ hasText: dataset.meta.targetNoteContentPrefix })
    .first()
  await targetCard.scrollIntoViewIfNeeded()
  await targetCard.click()
  const focusDialog = page.getByRole('dialog')
  await expect(focusDialog).toBeVisible()
  await focusDialog.getByRole('button', { name: 'Edit card' }).click()

  const editDialog = page.getByRole('dialog', { name: 'Edit card' })
  await expect(editDialog).toBeVisible()
  const updatedMarker = `BENCH_UPDATED_${iterationIndex}`
  const updatedContent = `${updatedMarker} 更新済みベンチマーク確認テキスト`
  await editDialog
    .getByPlaceholder('Enter body in Markdown (max 256 visible characters)...')
    .fill(updatedContent)

  const saveBtn = editDialog.getByRole('button', { name: 'Save changes' })
  const tEditStart = performance.now()
  await saveBtn.click()
  await expect(editDialog).toBeHidden()
  await expect(focusDialog).toBeVisible()
  await expect(focusDialog).toContainText(updatedMarker)
  await page.keyboard.press('Escape')
  await expect(focusDialog).toBeHidden()
  const editedCard = page
    .getByRole('article')
    .filter({ hasText: updatedMarker })
    .first()
  await expect(editedCard).toBeVisible()
  await editedCard
    .getByText(updatedMarker)
    .click({ modifiers: ['ControlOrMeta'] })
  await expect(editedCard).toHaveAttribute('aria-label', 'Selected card')
  await page.getByRole('button', { name: 'Pin selected cards' }).click()
  await page.waitForFunction(
    (marker) => {
      return Array.from(document.querySelectorAll('article')).some(
        (el) =>
          el.textContent?.includes(marker) &&
          el.querySelector('[aria-label="Pinned"]') !== null,
      )
    },
    updatedMarker,
    { polling: 'raf', timeout: 30_000 },
  )
  await waitForTwoRafs(page)
  const editAndPinMs = performance.now() - tEditStart

  const chromium =
    isBlink && cdp ? await collectChromiumMetrics(page, cdp) : undefined

  return {
    initialLoadMs: Number(initialLoadMs.toFixed(2)),
    filterHighTagMs: Number(filterHighTagMs.toFixed(2)),
    filterClearAfterHighMs: Number(filterClearAfterHighMs.toFixed(2)),
    filterLowTagMs: Number(filterLowTagMs.toFixed(2)),
    filterClearAfterLowMs: Number(filterClearAfterLowMs.toFixed(2)),
    filterDeckMs: Number(filterDeckMs.toFixed(2)),
    filterClearAfterDeckMs: Number(filterClearAfterDeckMs.toFixed(2)),
    editAndPinMs: Number(editAndPinMs.toFixed(2)),
    chromium,
  }
}

test.describe('E2E 描画・操作性能ベンチマーク', () => {
  for (const scale of SCALES) {
    test(`${scale}件データセット: 初期表示・フィルタ・局所更新 (warmup=${WARMUP_RUNS}, runs=${MEASURED_RUNS})`, async ({
      page,
    }, testInfo) => {
      const project = testInfo.project.name
      const isBlink = project === 'blink'

      let cdp: CDPSession | null = null
      if (isBlink) {
        await installLongTaskObserver(page)
        cdp = await page.context().newCDPSession(page)
        await cdp.send('Performance.enable')
      }

      const dataset = buildBenchmarkDataset(scale)

      // ウォームアップ 1 回
      await runSingleIteration(page, dataset, isBlink, cdp, 0)

      // 本計測 5 回
      const runs: RunMeasurement[] = []
      for (let i = 1; i <= MEASURED_RUNS; i++) {
        const measurement = await runSingleIteration(
          page,
          dataset,
          isBlink,
          cdp,
          i,
        )
        runs.push(measurement)
      }

      const medians = summarizeMedians(runs)
      const report: BenchmarkReport = {
        project,
        scale,
        measuredAt: new Date().toISOString(),
        warmupRuns: WARMUP_RUNS,
        measuredRuns: MEASURED_RUNS,
        runs,
        medians,
      }

      const outPath = writeBenchmarkReport(report)
      console.log(
        `[BENCH] ${project} (${scale} notes) medians ->`,
        JSON.stringify(medians),
        `saved: ${outPath}`,
      )

      expect(runs).toHaveLength(MEASURED_RUNS)
    })
  }
})
