import { execSync } from 'node:child_process'
import { defineConfig, type Plugin } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { normalizeRepositoryUrl } from './src/domain/buildInfo'

const PRODUCTION_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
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

export default defineConfig({
  base: './',
  define: {
    __APP_COMMIT_HASH__: JSON.stringify(getCommitHash()),
    __APP_REPO_URL__: JSON.stringify(getRepositoryUrl()),
  },
  plugins: [react(), tailwindcss(), cspMetaPlugin()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
