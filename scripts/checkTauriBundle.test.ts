import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { findForbiddenTokensInTauriBundle } from './checkTauriBundle'

const tempDirs: string[] = []

function createTempAssetsDir(): string {
  const dir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'fragmenta-tauri-bundle-check-'),
  )
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('checkTauriBundle', () => {
  it('returns empty array when no forbidden Web tokens exist in JS chunks', () => {
    const dir = createTempAssetsDir()
    fs.writeFileSync(
      path.join(dir, 'index-abc.js'),
      'invoke("kv_read_settings")',
    )

    expect(findForbiddenTokensInTauriBundle(dir)).toEqual([])
  })

  it('detects forbidden Web-only tokens in JS chunks', () => {
    const dir = createTempAssetsDir()
    fs.writeFileSync(
      path.join(dir, 'dataTransfer.js'),
      'const db = "fragmenta_snapshots_v1"',
    )
    fs.writeFileSync(
      path.join(dir, 'workspace.js'),
      'throw new Error("Check CORS policy")',
    )

    expect(findForbiddenTokensInTauriBundle(dir)).toEqual([
      { file: 'dataTransfer.js', token: 'fragmenta_snapshots_v1' },
      { file: 'workspace.js', token: 'CORS' },
    ])
  })
})
