import fs from 'node:fs'
import path from 'node:path'

export interface ThirdPartyPackageInfo {
  name: string
  version: string
  license: string
  author?: string
  licenseText?: string
}

interface RawPackageJson {
  name?: unknown
  version?: unknown
  license?: unknown
  licenses?: unknown
  author?: unknown
  dependencies?: Record<string, unknown>
  optionalDependencies?: Record<string, unknown>
}

const LICENSE_FILE_PATTERN = /^(licen[cs]e|copying)(\..+)?$/i

function readJsonFile(filePath: string): RawPackageJson | null {
  try {
    const raw = fs.readFileSync(filePath, 'utf8')
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    return parsed as RawPackageJson
  } catch {
    return null
  }
}

function normalizeLicenseField(pkg: RawPackageJson): string {
  if (typeof pkg.license === 'string' && pkg.license.trim()) {
    return pkg.license.trim()
  }
  if (
    typeof pkg.license === 'object' &&
    pkg.license !== null &&
    typeof (pkg.license as { type?: unknown }).type === 'string'
  ) {
    return (pkg.license as { type: string }).type.trim()
  }
  if (Array.isArray(pkg.licenses) && pkg.licenses.length > 0) {
    const types = pkg.licenses
      .map((item) =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as { type?: unknown }).type === 'string'
          ? (item as { type: string }).type.trim()
          : '',
      )
      .filter(Boolean)
    if (types.length > 0) return types.join(' OR ')
  }
  return 'UNKNOWN'
}

function normalizeAuthorField(author: unknown): string | undefined {
  if (typeof author === 'string' && author.trim()) {
    return author.trim()
  }
  if (
    typeof author === 'object' &&
    author !== null &&
    typeof (author as { name?: unknown }).name === 'string'
  ) {
    const name = (author as { name: string }).name.trim()
    return name || undefined
  }
  return undefined
}

function readLicenseText(packageDir: string): string | undefined {
  try {
    const entries = fs.readdirSync(packageDir, { withFileTypes: true })
    const candidates = entries
      .filter(
        (entry) => entry.isFile() && LICENSE_FILE_PATTERN.test(entry.name),
      )
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b))

    if (candidates.length === 0) return undefined
    const text = fs
      .readFileSync(path.join(packageDir, candidates[0]), 'utf8')
      .trim()
    return text || undefined
  } catch {
    return undefined
  }
}

function resolvePackageDir(
  pkgName: string,
  fromDir: string,
  rootDir: string,
): string | null {
  let current = path.resolve(fromDir)
  const resolvedRoot = path.resolve(rootDir)

  while (true) {
    const candidate = path.join(current, 'node_modules', ...pkgName.split('/'))
    if (fs.existsSync(path.join(candidate, 'package.json'))) {
      return candidate
    }
    if (current === resolvedRoot) break
    const parent = path.dirname(current)
    if (parent === current) break
    current = parent
  }

  return null
}

export interface CollectRuntimeDependenciesOptions {
  /** 除外するパッケージ名プレフィックス（Web ビルド時の '@tauri-apps/' 等） */
  excludePrefixes?: readonly string[]
}

/**
 * ルート package.json の dependencies（ランタイム依存のみ）を起点に、
 * node_modules 内の推移的依存を収集してライセンス情報を返す。
 */
export function collectRuntimeDependencies(
  rootDir: string,
  options: CollectRuntimeDependenciesOptions = {},
): ThirdPartyPackageInfo[] {
  const excludePrefixes = options.excludePrefixes ?? []
  const isExcluded = (name: string) =>
    excludePrefixes.some((prefix) => name.startsWith(prefix))

  const rootPkg = readJsonFile(path.join(rootDir, 'package.json'))
  if (!rootPkg) return []

  const initialDeps = Object.keys(rootPkg.dependencies ?? {}).filter(
    (name) => !isExcluded(name),
  )
  const queue: Array<{ pkgName: string; fromDir: string }> = initialDeps.map(
    (pkgName) => ({ pkgName, fromDir: rootDir }),
  )
  const visitedKey = new Set<string>()
  const collected: ThirdPartyPackageInfo[] = []

  while (queue.length > 0) {
    const { pkgName, fromDir } = queue.shift()!
    const pkgDir = resolvePackageDir(pkgName, fromDir, rootDir)
    if (!pkgDir) continue

    const pkgJson = readJsonFile(path.join(pkgDir, 'package.json'))
    if (!pkgJson) continue

    const name =
      typeof pkgJson.name === 'string' && pkgJson.name.trim()
        ? pkgJson.name.trim()
        : pkgName
    const version =
      typeof pkgJson.version === 'string' && pkgJson.version.trim()
        ? pkgJson.version.trim()
        : '0.0.0'
    const key = `${name}@${version}`

    if (visitedKey.has(key)) continue
    visitedKey.add(key)

    collected.push({
      name,
      version,
      license: normalizeLicenseField(pkgJson),
      author: normalizeAuthorField(pkgJson.author),
      licenseText: readLicenseText(pkgDir),
    })

    const childDeps = [
      ...Object.keys(pkgJson.dependencies ?? {}),
      ...Object.keys(pkgJson.optionalDependencies ?? {}),
    ].filter((childName) => !isExcluded(childName))
    for (const childName of childDeps) {
      queue.push({ pkgName: childName, fromDir: pkgDir })
    }
  }

  return collected.sort((a, b) => {
    const nameCmp = a.name.localeCompare(b.name)
    return nameCmp !== 0 ? nameCmp : a.version.localeCompare(b.version)
  })
}

/**
 * 収集した依存パッケージのライセンス情報を単一テキストへ整形する。
 */
export function formatThirdPartyLicenses(
  packages: ThirdPartyPackageInfo[],
): string {
  const header = [
    '# Third-Party Licenses',
    '',
    `Included runtime dependencies: ${packages.length}`,
    '',
  ]

  const sections = packages.map((pkg) => {
    const lines = [
      '================================================================================',
      `Package: ${pkg.name}@${pkg.version}`,
      `License: ${pkg.license}`,
    ]
    if (pkg.author) {
      lines.push(`Author: ${pkg.author}`)
    }
    lines.push('')
    lines.push(pkg.licenseText ?? '(License text file not included in package)')
    lines.push('')
    return lines.join('\n')
  })

  return [...header, ...sections].join('\n')
}

export interface GenerateThirdPartyLicensesOptions extends CollectRuntimeDependenciesOptions {
  /** デスクトップビルド時に追記する Rust クレートライセンス一覧ファイルパス */
  rustLicensesFilePath?: string
}

/**
 * 指定ルートディレクトリのランタイム依存ライセンス一覧テキストを生成する。
 */
export function generateThirdPartyLicensesText(
  rootDir: string,
  options: GenerateThirdPartyLicensesOptions = {},
): string {
  const npmText = formatThirdPartyLicenses(
    collectRuntimeDependencies(rootDir, options),
  )
  if (!options.rustLicensesFilePath) {
    return npmText
  }
  try {
    const rustText = fs
      .readFileSync(options.rustLicensesFilePath, 'utf8')
      .trim()
    if (!rustText) return npmText
    return [
      npmText.trimEnd(),
      '',
      '# Rust Crate Licenses (Desktop Build)',
      '',
      rustText,
      '',
    ].join('\n')
  } catch {
    return npmText
  }
}
