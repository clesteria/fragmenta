import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import {
  collectRuntimeDependencies,
  formatThirdPartyLicenses,
  generateThirdPartyLicensesText,
} from './thirdPartyLicenses'

const tempDirs: string[] = []

function createTempRoot(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fragmenta-lic-test-'))
  tempDirs.push(dir)
  return dir
}

function writePkg(
  baseDir: string,
  pkgName: string,
  pkgJson: Record<string, unknown>,
  licenseFile?: { name: string; content: string },
): void {
  const pkgDir = path.join(baseDir, 'node_modules', ...pkgName.split('/'))
  fs.mkdirSync(pkgDir, { recursive: true })
  fs.writeFileSync(path.join(pkgDir, 'package.json'), JSON.stringify(pkgJson))
  if (licenseFile) {
    fs.writeFileSync(path.join(pkgDir, licenseFile.name), licenseFile.content)
  }
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('thirdPartyLicenses', () => {
  it('dependencies とその推移的依存のみを収集し、devDependencies を除外する', () => {
    const root = createTempRoot()
    fs.writeFileSync(
      path.join(root, 'package.json'),
      JSON.stringify({
        name: 'app',
        version: '1.0.0',
        dependencies: {
          'pkg-a': '^1.0.0',
        },
        devDependencies: {
          'dev-only-pkg': '^1.0.0',
        },
      }),
    )

    writePkg(
      root,
      'pkg-a',
      {
        name: 'pkg-a',
        version: '1.2.3',
        license: 'MIT',
        author: { name: 'Alice' },
        dependencies: { '@scope/pkg-b': '^2.0.0' },
      },
      { name: 'LICENSE', content: 'MIT License Copyright (c) Alice' },
    )
    writePkg(
      root,
      '@scope/pkg-b',
      {
        name: '@scope/pkg-b',
        version: '2.0.1',
        license: 'Apache-2.0',
      },
      { name: 'LICENSE.md', content: 'Apache License 2.0' },
    )
    writePkg(
      root,
      'dev-only-pkg',
      {
        name: 'dev-only-pkg',
        version: '0.1.0',
        license: 'MIT',
      },
      { name: 'LICENSE', content: 'Dev License' },
    )

    const packages = collectRuntimeDependencies(root)
    expect(packages.map((p) => `${p.name}@${p.version}`)).toEqual([
      '@scope/pkg-b@2.0.1',
      'pkg-a@1.2.3',
    ])
    expect(packages[1].author).toBe('Alice')
    expect(packages[1].licenseText).toContain('Copyright (c) Alice')

    const text = formatThirdPartyLicenses(packages)
    expect(text).toContain('Included runtime dependencies: 2')
    expect(text).toContain('Package: pkg-a@1.2.3')
    expect(text).toContain('License: MIT')
    expect(text).toContain('MIT License Copyright (c) Alice')
    expect(text).not.toContain('dev-only-pkg')
  })

  it('実リポジトリのランタイム依存（solid-js 等）を抽出し、devDependencies（vitest 等）を含まない', () => {
    const text = generateThirdPartyLicensesText(process.cwd())
    expect(text).toContain('Package: solid-js@')
    expect(text).toContain('Package: @solidjs/web@')
    expect(text).toContain('Package: @lucide/solid@')
    expect(text).not.toContain('Package: jszip@')
    expect(text).not.toContain('Package: react-markdown@')
    expect(text).not.toContain('Package: vitest@')
    expect(text).not.toContain('Package: typescript@')
  })
})
