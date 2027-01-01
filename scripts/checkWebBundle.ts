import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/** Web ビルド成果物（dist/assets/*.js）への混入を禁止する Tauri 専用トークン */
export const FORBIDDEN_WEB_BUNDLE_TOKENS: readonly string[] = [
  '@tauri-apps',
  'credentials.json',
  'SettingsConflictDialog',
  'settings-json-corrupted',
  'kv_load_all',
  'kv_save_state',
  'kv_save_settings',
  'kv_read_settings',
  'fragmenta://menu-action',
  'plugin:event|listen',
  'plugin:event|unlisten',
  'import_pick_and_read_file',
  'window_set_zoom',
  'fragmenta_tauri_zoom_v1',
  'fonts_list_families',
  'fragmenta_display_fonts_v1',
  'font-list-load-error',
  'Failed to load system fonts',
  'Reset to System default',
  'Font settings',
  'No matching fonts',
]

export interface BundleViolation {
  file: string
  token: string
}

/** 指定ディレクトリ配下の JS チャンクを走査し、禁止トークンの混入箇所を返す */
export function findForbiddenTokensInBundle(
  assetsDir: string,
  forbiddenTokens: readonly string[] = FORBIDDEN_WEB_BUNDLE_TOKENS,
): BundleViolation[] {
  if (!fs.existsSync(assetsDir)) {
    throw new Error(`Bundle assets directory not found: ${assetsDir}`)
  }

  const jsFiles = fs
    .readdirSync(assetsDir)
    .filter((name) => name.endsWith('.js'))
    .sort()

  if (jsFiles.length === 0) {
    throw new Error(
      `No JS files found in bundle assets directory: ${assetsDir}`,
    )
  }

  const violations: BundleViolation[] = []
  for (const file of jsFiles) {
    const content = fs.readFileSync(path.join(assetsDir, file), 'utf8')
    for (const token of forbiddenTokens) {
      if (content.includes(token)) {
        violations.push({ file, token })
      }
    }
  }
  return violations
}

function main(): void {
  const assetsDir = path.resolve(process.cwd(), 'dist', 'assets')
  const violations = findForbiddenTokensInBundle(assetsDir)

  if (violations.length > 0) {
    console.error('Web bundle isolation check failed:')
    for (const v of violations) {
      console.error(`  - ${v.file}: forbidden token "${v.token}" found`)
    }
    process.exit(1)
  }

  console.log('Web bundle isolation check passed.')
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectExecution) {
  main()
}
