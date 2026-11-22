import { execSync } from 'node:child_process'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { normalizeRepositoryUrl } from './src/domain/buildInfo'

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
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
