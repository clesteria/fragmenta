import { spawn } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { chromium, type Browser, type Page } from '@playwright/test'

interface TargetSpec {
  name: string
  viewport: { width: number; height: number }
  deviceScaleFactor: number
  isMobile: boolean
  hasTouch: boolean
}

const PREVIEW_HOST = '127.0.0.1'
const PREVIEW_PORT = 4183
const PREVIEW_URL = `http://${PREVIEW_HOST}:${PREVIEW_PORT}`
const OUTPUT_DIR = path.resolve('docs/assets')

const TARGETS: TargetSpec[] = [
  {
    name: 'desktop',
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  },
  {
    name: 'mobile',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
]

async function waitForServer(url: string, timeoutMs = 30000): Promise<void> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // サーバー起動待ち
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`Preview server did not start within ${timeoutMs}ms: ${url}`)
}

/**
 * ページ上の UI 骨格・アイコン・配色を維持しつつ、テキスト全般を
 * スケルトン風の角丸バーへ置き換える（アプリ本体には手を加えない）。
 */
async function applySkeletonTextOverlay(page: Page): Promise<void> {
  await page.evaluate(() => {
    const EXISTING_ID = 'fragmenta-readme-skeleton-overlay'
    const existing = document.getElementById(EXISTING_ID)
    if (existing) existing.remove()

    interface BarRect {
      left: number
      top: number
      width: number
      height: number
      r: number
      g: number
      b: number
      alpha: number
    }

    const parseRgb = (color: string): [number, number, number] => {
      const m = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
      if (!m) return [120, 120, 120]
      return [Number(m[1]), Number(m[2]), Number(m[3])]
    }

    const isTransparent = (color: string): boolean => {
      if (color === 'transparent') return true
      const m = color.match(/rgba\([^,]+,[^,]+,[^,]+,\s*([0-9.]+)\)/)
      return m ? Number(m[1]) === 0 : false
    }

    const getClipRect = (el: Element): DOMRect => {
      let left = 0
      let top = 0
      let right = window.innerWidth
      let bottom = window.innerHeight

      let cur: Element | null = el
      while (cur && cur !== document.documentElement) {
        const style = window.getComputedStyle(cur)
        const ovX = style.overflowX
        const ovY = style.overflowY
        const clipsX =
          ovX === 'hidden' ||
          ovX === 'auto' ||
          ovX === 'scroll' ||
          ovX === 'clip'
        const clipsY =
          ovY === 'hidden' ||
          ovY === 'auto' ||
          ovY === 'scroll' ||
          ovY === 'clip'
        if (clipsX || clipsY) {
          const r = cur.getBoundingClientRect()
          if (clipsX) {
            left = Math.max(left, r.left)
            right = Math.min(right, r.right)
          }
          if (clipsY) {
            top = Math.max(top, r.top)
            bottom = Math.min(bottom, r.bottom)
          }
        }
        cur = cur.parentElement
      }
      return new DOMRect(
        left,
        top,
        Math.max(0, right - left),
        Math.max(0, bottom - top),
      )
    }

    // テキスト色透明化で SVG アイコン（currentColor）まで消えないよう、先に色を固定する
    const svgs = document.querySelectorAll('svg')
    for (const svg of svgs) {
      const computed = window.getComputedStyle(svg).color
      ;(svg as SVGElement).style.setProperty('color', computed, 'important')
    }

    const skipTags = new Set([
      'SCRIPT',
      'STYLE',
      'NOSCRIPT',
      'SVG',
      'TITLE',
      'TEXTAREA',
      'OPTION',
    ])

    const rawBars: BarRect[] = []
    const textParents = new Set<HTMLElement>()
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    )

    let node: Node | null = walker.nextNode()
    while (node) {
      const text = node.textContent ?? ''
      const parent = node.parentElement
      if (text.trim().length > 0 && parent) {
        let shouldSkip = false
        let check: Element | null = parent
        while (check) {
          if (
            skipTags.has(check.tagName.toUpperCase()) ||
            check.closest('svg')
          ) {
            shouldSkip = true
            break
          }
          check = check.parentElement
        }

        if (!shouldSkip) {
          const style = window.getComputedStyle(parent)
          if (
            style.display !== 'none' &&
            style.visibility !== 'hidden' &&
            Number(style.opacity) > 0 &&
            !isTransparent(style.color)
          ) {
            const clip = getClipRect(parent)
            if (clip.width > 0 && clip.height > 0) {
              const range = document.createRange()
              range.selectNodeContents(node)
              const rects = range.getClientRects()
              const [r, g, b] = parseRgb(style.color)
              const fontSize = parseFloat(style.fontSize) || 14
              const fontWeight = parseInt(style.fontWeight, 10) || 400
              const isBold = fontWeight >= 600
              const alpha = isBold ? 0.42 : 0.24
              const barHeight = Math.max(
                5,
                Math.round(Math.min(fontSize * 0.68, 13)),
              )

              for (const rect of rects) {
                if (rect.width < 2 || rect.height < 2) continue
                const cLeft = Math.max(rect.left, clip.left)
                const cRight = Math.min(rect.right, clip.right)
                const cTop = Math.max(rect.top, clip.top)
                const cBottom = Math.min(rect.bottom, clip.bottom)
                const cWidth = cRight - cLeft
                const cHeight = cBottom - cTop
                if (cWidth < 3 || cHeight < 3) continue

                const centerY = rect.top + rect.height / 2
                const bTop = centerY - barHeight / 2
                if (bTop + barHeight <= clip.top || bTop >= clip.bottom)
                  continue

                const clippedTop = Math.max(bTop, clip.top)
                const clippedHeight =
                  Math.min(bTop + barHeight, clip.bottom) - clippedTop
                if (clippedHeight < 2) continue

                rawBars.push({
                  left: cLeft,
                  top: clippedTop,
                  width: cWidth,
                  height: clippedHeight,
                  r,
                  g,
                  b,
                  alpha,
                })
              }
              textParents.add(parent)
            }
          }
        }
      }
      node = walker.nextNode()
    }

    // 同じ行で近接する断片（インラインコードや太字の境界）を 1 本のバーに統合する
    const merged: BarRect[] = []
    const sorted = rawBars.sort((a, b) =>
      Math.abs(a.top - b.top) < 3 ? a.left - b.left : a.top - b.top,
    )
    for (const bar of sorted) {
      const prev = merged[merged.length - 1]
      if (
        prev &&
        Math.abs(prev.top - bar.top) < 3 &&
        Math.abs(prev.height - bar.height) < 3 &&
        prev.alpha === bar.alpha &&
        prev.r === bar.r &&
        prev.g === bar.g &&
        prev.b === bar.b &&
        bar.left - (prev.left + prev.width) < 10
      ) {
        const right = Math.max(prev.left + prev.width, bar.left + bar.width)
        prev.width = right - prev.left
      } else {
        merged.push({ ...bar })
      }
    }

    // 元のテキストのみ透明化する
    for (const el of textParents) {
      el.style.setProperty('color', 'transparent', 'important')
      el.style.setProperty(
        '-webkit-text-fill-color',
        'transparent',
        'important',
      )
      el.style.setProperty('text-decoration-color', 'transparent', 'important')
    }

    const overlay = document.createElement('div')
    overlay.id = EXISTING_ID
    overlay.style.position = 'fixed'
    overlay.style.inset = '0'
    overlay.style.pointerEvents = 'none'
    overlay.style.zIndex = '99999'

    for (const bar of merged) {
      const div = document.createElement('div')
      div.style.position = 'absolute'
      div.style.left = `${bar.left}px`
      div.style.top = `${bar.top}px`
      div.style.width = `${bar.width}px`
      div.style.height = `${bar.height}px`
      div.style.borderRadius = '9999px'
      div.style.backgroundColor = `rgba(${bar.r}, ${bar.g}, ${bar.b}, ${bar.alpha})`
      overlay.appendChild(div)
    }

    document.body.appendChild(overlay)
  })
}

/**
 * デモビルド専用の UI（DEMO バッジ・注意通知トースト・通知件数バッジおよび警告強調スタイル）を
 * スクリーンショットへ写り込ませない。
 */
async function hideDemoOnlyUi(page: Page): Promise<void> {
  // 起動直後のデモ通知トーストを閉じる
  const closeToastButtons = page.locator(
    'div[aria-live="polite"] button[aria-label="Close notification"]',
  )
  while ((await closeToastButtons.count()) > 0) {
    await closeToastButtons.first().click()
    await page.waitForTimeout(220)
  }

  // アクションメニュー経由で常駐通知を消去し、通知件数バッジと警告強調スタイルを通常状態へ戻す
  const menuButton = page.getByRole('button', {
    name: 'Display and actions menu',
  })
  if (await menuButton.isVisible()) {
    await menuButton.click()
    const notificationsButton = page.getByRole('button', {
      name: 'Notifications',
      exact: true,
    })
    if (await notificationsButton.isVisible()) {
      await notificationsButton.click()
      const notificationDialog = page.getByRole('dialog', {
        name: 'Notification list',
      })
      const clearAllButton = notificationDialog.getByRole('button', {
        name: 'Clear all',
      })
      await clearAllButton.click()
      await page.waitForTimeout(150)
    } else {
      await page.keyboard.press('Escape')
    }
  }

  // 常時表示の DEMO バッジを非表示にする
  await page.evaluate(() => {
    const demoBadge = document.querySelector(
      'button[aria-label="Demo environment notice"]',
    )
    if (demoBadge) {
      demoBadge.remove()
    }
  })
}

async function captureTheme(
  browser: Browser,
  spec: TargetSpec,
  theme: 'light' | 'dark',
): Promise<Buffer> {
  const context = await browser.newContext({
    viewport: spec.viewport,
    deviceScaleFactor: spec.deviceScaleFactor,
    isMobile: spec.isMobile,
    hasTouch: spec.hasTouch,
    locale: 'en-US',
    colorScheme: theme,
  })
  try {
    const page = await context.newPage()
    await page.addInitScript((targetTheme) => {
      localStorage.setItem('fragmenta_theme_v1', targetTheme)
      localStorage.setItem('fragmenta_locale_v1', 'en')
    }, theme)

    await page.goto(PREVIEW_URL, { waitUntil: 'networkidle' })
    await page.waitForSelector('article', { timeout: 15000 })
    await hideDemoOnlyUi(page)
    // フォント・メイソンリー計算・テーマ適用を安定させる
    await page.evaluate(() => document.fonts?.ready)
    await page.waitForTimeout(350)

    await applySkeletonTextOverlay(page)
    await page.waitForTimeout(100)

    return await page.screenshot({ fullPage: false })
  } finally {
    await context.close()
  }
}

async function composeSplitImage(
  browser: Browser,
  lightPng: Buffer,
  darkPng: Buffer,
  format: 'png' | 'webp' = 'webp',
  angleDeg = 12,
): Promise<Buffer> {
  const context = await browser.newContext()
  try {
    const page = await context.newPage()
    const dataUrl = await page.evaluate(
      async ({ lightB64, darkB64, mimeType, quality, deg }) => {
        const loadImg = (b64: string): Promise<HTMLImageElement> =>
          new Promise((resolve, reject) => {
            const img = new Image()
            img.onload = () => resolve(img)
            img.onerror = reject
            img.src = `data:image/png;base64,${b64}`
          })
        const [lightImg, darkImg] = await Promise.all([
          loadImg(lightB64),
          loadImg(darkB64),
        ])
        const w = lightImg.width
        const h = lightImg.height
        // PC・モバイルで見た目の角度を揃えるため高さ基準で `/` 境界のオフセットを算出
        const halfShift = Math.round((h * Math.tan((deg * Math.PI) / 180)) / 2)
        const maxShift = Math.round(w * 0.25)
        const offset = Math.min(halfShift, maxShift)
        const topX = Math.round(w / 2 + offset)
        const bottomX = Math.round(w / 2 - offset)

        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Failed to get 2D canvas context')

        // ベースに dark を描画し、左側の斜め領域に light をクリップ描画する
        ctx.drawImage(darkImg, 0, 0)

        ctx.save()
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(topX, 0)
        ctx.lineTo(bottomX, h)
        ctx.lineTo(0, h)
        ctx.closePath()
        ctx.clip()
        ctx.drawImage(lightImg, 0, 0)
        ctx.restore()

        // 境界線（控えめに視認性を確保）
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(topX, 0)
        ctx.lineTo(bottomX, h)
        ctx.strokeStyle = 'rgba(128, 128, 128, 0.4)'
        ctx.lineWidth = Math.max(2, Math.round(w / 600))
        ctx.stroke()
        ctx.restore()

        return quality !== undefined
          ? canvas.toDataURL(mimeType, quality)
          : canvas.toDataURL(mimeType)
      },
      {
        lightB64: lightPng.toString('base64'),
        darkB64: darkPng.toString('base64'),
        mimeType: format === 'webp' ? 'image/webp' : 'image/png',
        quality: format === 'webp' ? 0.9 : undefined,
        deg: angleDeg,
      },
    )
    const base64 = dataUrl.replace(/^data:image\/(png|webp);base64,/, '')
    return Buffer.from(base64, 'base64')
  } finally {
    await context.close()
  }
}

async function composeHeroImage(
  browser: Browser,
  desktopPng: Buffer,
  mobilePng: Buffer,
  format: 'png' | 'webp' = 'webp',
): Promise<Buffer> {
  const context = await browser.newContext()
  try {
    const page = await context.newPage()
    const dataUrl = await page.evaluate(
      async ({ desktopB64, mobileB64, mimeType, quality }) => {
        const loadImg = (b64: string): Promise<HTMLImageElement> =>
          new Promise((resolve, reject) => {
            const img = new Image()
            img.onload = () => resolve(img)
            img.onerror = reject
            img.src = `data:image/png;base64,${b64}`
          })
        const [desktopImg, mobileImg] = await Promise.all([
          loadImg(desktopB64),
          loadImg(mobileB64),
        ])

        const traceRoundedRect = (
          ctx: CanvasRenderingContext2D,
          x: number,
          y: number,
          w: number,
          h: number,
          r: number,
        ): void => {
          ctx.beginPath()
          ctx.moveTo(x + r, y)
          ctx.lineTo(x + w - r, y)
          ctx.quadraticCurveTo(x + w, y, x + w, y + r)
          ctx.lineTo(x + w, y + h - r)
          ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
          ctx.lineTo(x + r, y + h)
          ctx.quadraticCurveTo(x, y + h, x, y + h - r)
          ctx.lineTo(x, y + r)
          ctx.quadraticCurveTo(x, y, x + r, y)
          ctx.closePath()
        }

        // レイアウト定数（OS 非依存の PC＋モバイル オーバーラップ構成）
        const padLeft = 56
        const padTop = 36
        const padRight = 56
        const padBottom = 56

        const desktopW = 1600
        const desktopH = Math.round(
          (desktopW * desktopImg.height) / desktopImg.width,
        )
        const desktopRadius = 20

        const mobileScreenW = 300
        const mobileScreenH = Math.round(
          (mobileScreenW * mobileImg.height) / mobileImg.width,
        )
        const bezel = 11
        const phoneW = mobileScreenW + bezel * 2
        const phoneH = mobileScreenH + bezel * 2
        const phoneOuterRadius = 38
        const phoneInnerRadius = phoneOuterRadius - bezel

        const phoneRightOverhang = 112
        const phoneBottomOverhang = 24

        const desktopX = padLeft
        const desktopY = padTop
        const phoneX = desktopX + desktopW + phoneRightOverhang - phoneW
        const phoneY = desktopY + desktopH + phoneBottomOverhang - phoneH

        const canvas = document.createElement('canvas')
        canvas.width = desktopX + desktopW + phoneRightOverhang + padRight
        canvas.height = desktopY + desktopH + phoneBottomOverhang + padBottom
        const ctx = canvas.getContext('2d')
        if (!ctx) throw new Error('Failed to get 2D canvas context')

        // 背景は透過のまま維持する
        ctx.clearRect(0, 0, canvas.width, canvas.height)

        // PC 側：ドロップシャドウ＋角丸クリップ＋薄い枠線（OS 固有装飾なし）
        ctx.save()
        ctx.shadowColor = 'rgba(0, 0, 0, 0.22)'
        ctx.shadowBlur = 40
        ctx.shadowOffsetX = 0
        ctx.shadowOffsetY = 14
        traceRoundedRect(
          ctx,
          desktopX,
          desktopY,
          desktopW,
          desktopH,
          desktopRadius,
        )
        ctx.fillStyle = '#20242c'
        ctx.fill()
        ctx.restore()

        ctx.save()
        traceRoundedRect(
          ctx,
          desktopX,
          desktopY,
          desktopW,
          desktopH,
          desktopRadius,
        )
        ctx.clip()
        ctx.drawImage(desktopImg, desktopX, desktopY, desktopW, desktopH)
        ctx.restore()

        ctx.save()
        traceRoundedRect(
          ctx,
          desktopX,
          desktopY,
          desktopW,
          desktopH,
          desktopRadius,
        )
        ctx.strokeStyle = 'rgba(128, 128, 128, 0.35)'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.restore()

        // モバイル側：ドロップシャドウ＋端末風ベゼル＋角丸スクリーン
        ctx.save()
        ctx.shadowColor = 'rgba(0, 0, 0, 0.36)'
        ctx.shadowBlur = 34
        ctx.shadowOffsetX = -6
        ctx.shadowOffsetY = 14
        traceRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, phoneOuterRadius)
        ctx.fillStyle = '#22262e'
        ctx.fill()
        ctx.restore()

        ctx.save()
        traceRoundedRect(
          ctx,
          phoneX + bezel,
          phoneY + bezel,
          mobileScreenW,
          mobileScreenH,
          phoneInnerRadius,
        )
        ctx.clip()
        ctx.drawImage(
          mobileImg,
          phoneX + bezel,
          phoneY + bezel,
          mobileScreenW,
          mobileScreenH,
        )
        ctx.restore()

        ctx.save()
        traceRoundedRect(
          ctx,
          phoneX + bezel,
          phoneY + bezel,
          mobileScreenW,
          mobileScreenH,
          phoneInnerRadius,
        )
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)'
        ctx.lineWidth = 1
        ctx.stroke()
        ctx.restore()

        ctx.save()
        traceRoundedRect(ctx, phoneX, phoneY, phoneW, phoneH, phoneOuterRadius)
        ctx.strokeStyle = 'rgba(160, 170, 185, 0.45)'
        ctx.lineWidth = 2
        ctx.stroke()
        ctx.restore()

        return quality !== undefined
          ? canvas.toDataURL(mimeType, quality)
          : canvas.toDataURL(mimeType)
      },
      {
        desktopB64: desktopPng.toString('base64'),
        mobileB64: mobilePng.toString('base64'),
        mimeType: format === 'webp' ? 'image/webp' : 'image/png',
        quality: format === 'webp' ? 0.9 : undefined,
      },
    )
    const base64 = dataUrl.replace(/^data:image\/(png|webp);base64,/, '')
    return Buffer.from(base64, 'base64')
  } finally {
    await context.close()
  }
}

async function main(): Promise<void> {
  await mkdir(OUTPUT_DIR, { recursive: true })

  const previewProc = spawn(
    'npm',
    [
      'run',
      'preview',
      '--',
      '--outDir',
      'dist-demo',
      '--host',
      PREVIEW_HOST,
      '--port',
      String(PREVIEW_PORT),
      '--strictPort',
      '--bypass-lock',
    ],
    {
      stdio: 'ignore',
      detached: false,
    },
  )

  let browser: Browser | undefined
  try {
    await waitForServer(PREVIEW_URL)
    browser = await chromium.launch()

    const splitImages = new Map<string, Buffer>()
    for (const spec of TARGETS) {
      const lightPng = await captureTheme(browser, spec, 'light')
      const darkPng = await captureTheme(browser, spec, 'dark')
      const splitPng = await composeSplitImage(
        browser,
        lightPng,
        darkPng,
        'png',
        12,
      )
      splitImages.set(spec.name, splitPng)
    }

    const desktopPng = splitImages.get('desktop')
    const mobilePng = splitImages.get('mobile')
    if (!desktopPng || !mobilePng) {
      throw new Error('Missing desktop or mobile split image')
    }

    const heroWebp = await composeHeroImage(
      browser,
      desktopPng,
      mobilePng,
      'webp',
    )
    const outPath = path.join(OUTPUT_DIR, 'readme-hero.webp')
    await writeFile(outPath, heroWebp)
    console.log(
      `Generated ${path.relative(process.cwd(), outPath)} (${(heroWebp.byteLength / 1024).toFixed(1)} KB)`,
    )
  } finally {
    await browser?.close()
    previewProc.kill('SIGTERM')
  }
}

main().catch((err: unknown) => {
  console.error(err)
  process.exit(1)
})
