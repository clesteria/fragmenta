import path from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  findForbiddenTokensInBundle,
  type BundleViolation,
} from './checkWebBundle.ts'

/** Tauri ビルド成果物（dist-tauri/assets/*.js）への混入を禁止する Web 専用トークン */
export const FORBIDDEN_TAURI_BUNDLE_TOKENS: readonly string[] = [
  'fragmenta_snapshots_v1',
  'fragmenta_images_v1',
  'fragmenta_byos_pkce_pending_v1',
  'fragmenta_pending_remote_connect_v1',
  'CORS',
]

export function findForbiddenTokensInTauriBundle(
  assetsDir: string,
): BundleViolation[] {
  return findForbiddenTokensInBundle(assetsDir, FORBIDDEN_TAURI_BUNDLE_TOKENS)
}

function main(): void {
  const assetsDir = path.resolve(process.cwd(), 'dist-tauri', 'assets')
  const violations = findForbiddenTokensInTauriBundle(assetsDir)

  if (violations.length > 0) {
    console.error('Tauri bundle isolation check failed:')
    for (const v of violations) {
      console.error(`  - ${v.file}: forbidden token "${v.token}" found`)
    }
    process.exit(1)
  }

  console.log('Tauri bundle isolation check passed.')
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectExecution) {
  main()
}
