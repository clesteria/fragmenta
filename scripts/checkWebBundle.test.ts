import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { findForbiddenTokensInBundle } from './checkWebBundle'

const tempDirs: string[] = []

function createTempAssetsDir(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fragmenta-bundle-check-'))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('checkWebBundle', () => {
  it('returns empty array when no forbidden tokens exist in JS chunks', () => {
    const dir = createTempAssetsDir()
    fs.writeFileSync(path.join(dir, 'index-abc.js'), 'console.log("hello web")')
    fs.writeFileSync(path.join(dir, 'style-abc.css'), 'credentials.json')

    expect(findForbiddenTokensInBundle(dir)).toEqual([])
  })

  it('detects forbidden Tauri tokens in JS chunks', () => {
    const dir = createTempAssetsDir()
    fs.writeFileSync(path.join(dir, 'a.js'), 'const x = "credentials.json"')
    fs.writeFileSync(path.join(dir, 'b.js'), 'invoke("kv_read_settings")')

    expect(findForbiddenTokensInBundle(dir)).toEqual([
      { file: 'a.js', token: 'credentials.json' },
      { file: 'b.js', token: 'kv_read_settings' },
    ])
  })

  it('throws when assets directory does not exist', () => {
    const missing = path.join(os.tmpdir(), 'fragmenta-nonexistent-assets-dir')
    expect(() => findForbiddenTokensInBundle(missing)).toThrow('not found')
  })

  it('throws when assets directory contains no JS files', () => {
    const dir = createTempAssetsDir()
    fs.writeFileSync(path.join(dir, 'index.css'), 'body {}')
    expect(() => findForbiddenTokensInBundle(dir)).toThrow('No JS files found')
  })
})
