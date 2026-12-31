import { createLocalizedError, type LocalizedText } from '../domain'
import { base64ToUint8Array, invokeTauri } from './runtime'

const IMPORT_ERROR_MESSAGES: Record<string, LocalizedText> = {
  IMPORT_INVALID_PATH: {
    en: 'Invalid import file path',
    ja: 'インポートファイルのパスが不正です',
  },
  IMPORT_NOT_REGULAR_FILE: {
    en: 'Selected path is not a regular file',
    ja: '選択されたパスは通常ファイルではありません',
  },
  IMPORT_FILE_TOO_LARGE: {
    en: 'Import file exceeds the 100 MB limit',
    ja: 'インポートファイルがサイズ上限（100 MB）を超えています',
  },
  IMPORT_READ_FAILED: {
    en: 'Failed to read import file',
    ja: 'インポートファイルの読み込みに失敗しました',
  },
}

interface PickedImportFilePayload {
  fileName: string
  dataBase64: string
}

function isPickedImportFilePayload(
  value: unknown,
): value is PickedImportFilePayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return false
  }
  const candidate = value as Record<string, unknown>
  return (
    typeof candidate.fileName === 'string' &&
    typeof candidate.dataBase64 === 'string'
  )
}

function extractErrorCode(err: unknown): string {
  if (typeof err === 'string') return err.trim()
  if (err instanceof Error) return err.message.trim()
  return ''
}

/**
 * Tauri の単一 IPC コマンド（`import_pick_and_read_file`）を呼び出し、
 * ファイル選択ダイアログから読み込んだ内容を `File` として返す。
 * キャンセル時（または非 Tauri ビルド時）は `null` を返す。
 */
export async function pickAndReadImportFile(): Promise<File | null> {
  if (import.meta.env.VITE_TAURI !== 'true') {
    return null
  }

  let result: unknown
  try {
    result = await invokeTauri<unknown>('import_pick_and_read_file')
  } catch (err) {
    const code = extractErrorCode(err)
    const localized = IMPORT_ERROR_MESSAGES[code]
    if (localized) {
      throw createLocalizedError(localized, { cause: err })
    }
    throw err
  }

  if (result === null || result === undefined) {
    return null
  }

  if (!isPickedImportFilePayload(result)) {
    throw createLocalizedError(IMPORT_ERROR_MESSAGES.IMPORT_READ_FAILED)
  }

  const bytes = new Uint8Array(base64ToUint8Array(result.dataBase64))
  const fileName = result.fileName.trim() || 'import.json.gz'
  return new File([bytes], fileName)
}
