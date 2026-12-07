import fs from 'node:fs'
import path from 'node:path'
import type { CDPSession, Page } from '@playwright/test'
import type { DatasetScale } from './seed'

export interface ChromiumMetricsSnapshot {
  jsHeapUsedMB: number
  layoutDurationMs: number
  scriptDurationMs: number
  nodes: number
  longTaskCount: number
  longTaskTotalMs: number
}

export interface RunMeasurement {
  initialLoadMs: number
  filterHighTagMs: number
  filterClearAfterHighMs: number
  filterLowTagMs: number
  filterClearAfterLowMs: number
  filterDeckMs: number
  filterClearAfterDeckMs: number
  editAndPinMs: number
  chromium?: ChromiumMetricsSnapshot
}

export interface MedianSummary {
  initialLoadMs: number
  filterHighTagMs: number
  filterClearAfterHighMs: number
  filterLowTagMs: number
  filterClearAfterLowMs: number
  filterDeckMs: number
  filterClearAfterDeckMs: number
  editAndPinMs: number
  chromium?: {
    jsHeapUsedMB: number
    layoutDurationMs: number
    scriptDurationMs: number
    nodes: number
    longTaskCount: number
    longTaskTotalMs: number
  }
}

export interface BenchmarkReport {
  project: string
  scale: DatasetScale
  measuredAt: string
  warmupRuns: number
  measuredRuns: number
  runs: RunMeasurement[]
  medians: MedianSummary
}

export function computeMedian(values: number[]): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const val =
    sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid]
  return Number(val.toFixed(2))
}

/**
 * ページ内で requestAnimationFrame を 2 回待機し、ペイント完了を保証する。
 */
export async function waitForTwoRafs(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => resolve())
        })
      }),
  )
}

/**
 * Chromium（blink）向けに Long Task 計測オブザーバーを初期化する。
 */
export async function installLongTaskObserver(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const win = window as unknown as {
      __benchLongTasks?: Array<{ duration: number }>
    }
    win.__benchLongTasks = []
    if (
      typeof PerformanceObserver !== 'undefined' &&
      (
        PerformanceObserver.supportedEntryTypes as readonly string[] | undefined
      )?.includes('longtask')
    ) {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          win.__benchLongTasks?.push({ duration: entry.duration })
        }
      })
      observer.observe({ entryTypes: ['longtask'] })
    }
  })
}

export async function resetLongTaskBuffer(page: Page): Promise<void> {
  await page.evaluate(() => {
    const win = window as unknown as {
      __benchLongTasks?: Array<{ duration: number }>
    }
    win.__benchLongTasks = []
  })
}

export async function collectChromiumMetrics(
  page: Page,
  cdp: CDPSession,
): Promise<ChromiumMetricsSnapshot> {
  const { metrics } = await cdp.send('Performance.getMetrics')
  const map = new Map<string, number>()
  for (const m of metrics) {
    map.set(m.name, m.value)
  }

  const longTasks = await page.evaluate(() => {
    const win = window as unknown as {
      __benchLongTasks?: Array<{ duration: number }>
    }
    return win.__benchLongTasks ?? []
  })

  const longTaskTotalMs = longTasks.reduce((sum, t) => sum + t.duration, 0)

  return {
    jsHeapUsedMB: Number(
      ((map.get('JSHeapUsedSize') ?? 0) / (1024 * 1024)).toFixed(2),
    ),
    layoutDurationMs: Number(
      ((map.get('LayoutDuration') ?? 0) * 1000).toFixed(2),
    ),
    scriptDurationMs: Number(
      ((map.get('ScriptDuration') ?? 0) * 1000).toFixed(2),
    ),
    nodes: Math.round(map.get('Nodes') ?? 0),
    longTaskCount: longTasks.length,
    longTaskTotalMs: Number(longTaskTotalMs.toFixed(2)),
  }
}

export function summarizeMedians(runs: RunMeasurement[]): MedianSummary {
  const chromiumRuns = runs
    .map((r) => r.chromium)
    .filter((c): c is ChromiumMetricsSnapshot => Boolean(c))

  const summary: MedianSummary = {
    initialLoadMs: computeMedian(runs.map((r) => r.initialLoadMs)),
    filterHighTagMs: computeMedian(runs.map((r) => r.filterHighTagMs)),
    filterClearAfterHighMs: computeMedian(
      runs.map((r) => r.filterClearAfterHighMs),
    ),
    filterLowTagMs: computeMedian(runs.map((r) => r.filterLowTagMs)),
    filterClearAfterLowMs: computeMedian(
      runs.map((r) => r.filterClearAfterLowMs),
    ),
    filterDeckMs: computeMedian(runs.map((r) => r.filterDeckMs)),
    filterClearAfterDeckMs: computeMedian(
      runs.map((r) => r.filterClearAfterDeckMs),
    ),
    editAndPinMs: computeMedian(runs.map((r) => r.editAndPinMs)),
  }

  if (chromiumRuns.length > 0) {
    summary.chromium = {
      jsHeapUsedMB: computeMedian(chromiumRuns.map((c) => c.jsHeapUsedMB)),
      layoutDurationMs: computeMedian(
        chromiumRuns.map((c) => c.layoutDurationMs),
      ),
      scriptDurationMs: computeMedian(
        chromiumRuns.map((c) => c.scriptDurationMs),
      ),
      nodes: computeMedian(chromiumRuns.map((c) => c.nodes)),
      longTaskCount: computeMedian(chromiumRuns.map((c) => c.longTaskCount)),
      longTaskTotalMs: computeMedian(
        chromiumRuns.map((c) => c.longTaskTotalMs),
      ),
    }
  }

  return summary
}

export function writeBenchmarkReport(report: BenchmarkReport): string {
  const outDir = path.resolve(process.cwd(), 'bench-results')
  fs.mkdirSync(outDir, { recursive: true })
  const outPath = path.join(
    outDir,
    `bench-${report.project}-${report.scale}.json`,
  )
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8')
  return outPath
}
