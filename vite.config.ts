import { execSync } from 'node:child_process'
import path from 'node:path'
import { loadEnv, type Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import solid from '@solidjs/vite-plugin'
import tailwindcss from '@tailwindcss/vite'
import { normalizeRepositoryUrl } from './src/domain/buildInfo.ts'
import {
  buildFaviconAttrs,
  isDemoBuildFlag,
  replaceTitleTag,
  resolveAppTitle,
  resolveFaviconHref,
} from './src/domain/headMeta.ts'
import { generateThirdPartyLicensesText } from './scripts/thirdPartyLicenses.ts'

const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' blob: data: https:",
  "connect-src 'self' https:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

function cspMetaPlugin(): Plugin {
  return {
    name: 'fragmenta-csp-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: {
            'http-equiv': 'Content-Security-Policy',
            content: PRODUCTION_CSP,
          },
          injectTo: 'head-prepend',
        },
      ]
    },
  }
}

function thirdPartyLicensesPlugin(isTauri: boolean): Plugin {
  const fileName = 'THIRD-PARTY-LICENSES.txt'
  let cachedText: string | null = null
  const getText = () => {
    if (cachedText === null) {
      cachedText = generateThirdPartyLicensesText(
        process.cwd(),
        isTauri
          ? {
              rustLicensesFilePath:
                process.env.FRAGMENTA_RUST_LICENSES_FILE ||
                path.resolve(
                  process.cwd(),
                  'src-tauri/target/THIRD-PARTY-RUST-LICENSES.txt',
                ),
            }
          : {
              excludePrefixes: ['@tauri-apps/'],
            },
      )
    }
    return cachedText
  }

  return {
    name: 'fragmenta-third-party-licenses',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url ?? '').split('?')[0]
        if (reqPath.endsWith(`/${fileName}`)) {
          res.setHeader('Content-Type', 'text/plain; charset=utf-8')
          res.end(getText())
          return
        }
        next()
      })
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName,
        source: getText(),
      })
    },
  }
}

function getCommitHash(): string {
  try {
    return (
      execSync('git rev-parse HEAD', {
        stdio: ['ignore', 'pipe', 'ignore'],
      })
        .toString()
        .trim() || 'unknown'
    )
  } catch {
    return 'unknown'
  }
}

function getRepositoryUrl(): string {
  if (process.env.CI_PROJECT_URL) {
    const normalized = normalizeRepositoryUrl(process.env.CI_PROJECT_URL)
    if (normalized) return normalized
  }
  try {
    const remoteUrl = execSync('git config --get remote.origin.url', {
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString()
      .trim()
    return normalizeRepositoryUrl(remoteUrl)
  } catch {
    return ''
  }
}

function themeInitScriptPlugin(): Plugin {
  return {
    name: 'fragmenta-theme-init-script',
    transformIndexHtml: {
      order: 'post',
      handler() {
        // public/theme-init.js を同期読み込みし、初期描画時のテーマちらつき防止と
        // 本番 CSP（script-src 'self'）準拠を両立させる（Vite の非モジュール script 警告も回避）
        return [
          {
            tag: 'script',
            attrs: { src: './theme-init.js' },
            injectTo: 'head',
          },
        ]
      },
    },
  }
}

function headMetaPlugin(appTitle: string, faviconHref: string): Plugin {
  return {
    name: 'fragmenta-head-meta',
    transformIndexHtml(html) {
      return {
        html: replaceTitleTag(html, appTitle),
        tags: [
          {
            tag: 'link',
            attrs: buildFaviconAttrs(faviconHref),
            injectTo: 'head',
          },
        ],
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const isDemo = isDemoBuildFlag(env.VITE_IS_DEMO)
  const isTauri =
    env.VITE_TAURI === 'true' ||
    process.env.VITE_TAURI === 'true' ||
    Boolean(process.env.TAURI_ENV_PLATFORM) ||
    mode === 'tauri'
  const appTitle = resolveAppTitle(env.VITE_APP_TITLE, isDemo)
  const faviconHref = resolveFaviconHref(env.VITE_FAVICON_URL)

  return {
    base: './',
    server: isTauri
      ? {
          port: 5173,
          strictPort: true,
        }
      : undefined,
    resolve:
      mode === 'test'
        ? {
            alias: {
              'solid-js': path.resolve(
                process.cwd(),
                'node_modules/solid-js/dist/solid.dev.js',
              ),
            },
          }
        : undefined,
    define: {
      __APP_COMMIT_HASH__: JSON.stringify(getCommitHash()),
      __APP_REPO_URL__: JSON.stringify(getRepositoryUrl()),
      ...(mode !== 'test'
        ? {
            'import.meta.env.VITE_TAURI': JSON.stringify(isTauri ? 'true' : ''),
          }
        : {}),
    },
    plugins: [
      solid(),
      tailwindcss(),
      ...(isTauri ? [] : [cspMetaPlugin()]),
      headMetaPlugin(appTitle, faviconHref),
      themeInitScriptPlugin(),
      thirdPartyLicensesPlugin(isTauri),
    ],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-solid',
                test: /node_modules[\\/](?:solid-js|@solidjs[\\/]web)[\\/]/,
              },
              {
                name: 'vendor-icons',
                test: /node_modules[\\/]@lucide[\\/]solid[\\/]/,
              },
              {
                // 複数の遅延ロードモーダル間で共有される軽量 UI 部品・文言群
                name: 'modal-shared',
                test: /[\\/]src[\\/](?:components[\\/]ui[\\/](?:ModalHeader|FieldInput|StatusBanner|ConflictBanner)\.tsx|domain[\\/]disclaimer\.ts|hooks[\\/]useModalSubmitShortcut\.ts)$/,
              },
            ],
          },
        },
      },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
      server: {
        deps: {
          inline: ['solid-js', '@solidjs/signals'],
        },
      },
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html', 'json-summary'],
        include: [
          'src/domain/**/*.ts',
          'src/byos/**/*.ts',
          'src/repositories/**/*.ts',
          'src/storage/**/*.ts',
        ],
        exclude: [
          '**/*.test.ts',
          '**/*.bench.ts',
          '**/index.ts',
          'src/repositories/noteRepository.ts',
          'src/types/**',
          'src/main.tsx',
          'src/App.tsx',
        ],
      },
    },
  }
})
