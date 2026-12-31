import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { hasLocalizedText, resolveLocalizedErrorMessage } from '../domain'
import { uint8ArrayToBase64, type TauriInternals } from './runtime'
import { pickAndReadImportFile } from './fileImport'

function stubTauriInvoke(
  impl: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>,
) {
  const invoke = vi.fn(impl)
  vi.stubGlobal('window', {
    __TAURI_INTERNALS__: {
      invoke: invoke as TauriInternals['invoke'],
    } satisfies TauriInternals,
  })
  return invoke
}

describe('pickAndReadImportFile', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_TAURI', 'true')
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('非 Tauri ビルドでは invoke を呼ばず null を返す', async () => {
    vi.stubEnv('VITE_TAURI', 'false')
    const invoke = stubTauriInvoke(async () => null)

    const result = await pickAndReadImportFile()
    expect(result).toBeNull()
    expect(invoke).not.toHaveBeenCalled()
  })

  it('キャンセル時（null）は null を返す', async () => {
    const invoke = stubTauriInvoke(async () => null)

    const result = await pickAndReadImportFile()
    expect(result).toBeNull()
    expect(invoke).toHaveBeenCalledWith('import_pick_and_read_file', undefined)
  })

  it('正常なバイナリ（.json.gz）と .json の戻り値を File として復元する', async () => {
    const gzBytes = new Uint8Array([0x1f, 0x8b, 0x08, 0x00, 0xff, 0xfe])
    stubTauriInvoke(async () => ({
      fileName: 'backup.json.gz',
      dataBase64: uint8ArrayToBase64(gzBytes),
    }))

    const gzFile = await pickAndReadImportFile()
    expect(gzFile).not.toBeNull()
    expect(gzFile?.name).toBe('backup.json.gz')
    expect(new Uint8Array(await gzFile!.arrayBuffer())).toEqual(gzBytes)

    const jsonBytes = new TextEncoder().encode('{"ok":true}')
    stubTauriInvoke(async () => ({
      fileName: 'workspace.json',
      dataBase64: uint8ArrayToBase64(jsonBytes),
    }))

    const jsonFile = await pickAndReadImportFile()
    expect(jsonFile?.name).toBe('workspace.json')
    expect(await jsonFile!.text()).toBe('{"ok":true}')
  })

  it('異常な戻り値形式は LocalizedError として拒否する', async () => {
    const invalidPayloads: unknown[] = [
      'invalid',
      123,
      [],
      { fileName: 'only-name.json' },
      { dataBase64: 'YWJj' },
      { fileName: 123, dataBase64: 'YWJj' },
    ]

    for (const payload of invalidPayloads) {
      stubTauriInvoke(async () => payload)
      await expect(pickAndReadImportFile()).rejects.toSatisfy(
        (err: unknown) =>
          hasLocalizedText(err) &&
          resolveLocalizedErrorMessage(err, 'ja') ===
            'インポートファイルの読み込みに失敗しました',
      )
    }
  })

  it.each([
    [
      'IMPORT_INVALID_PATH',
      'Invalid import file path',
      'インポートファイルのパスが不正です',
    ],
    [
      'IMPORT_NOT_REGULAR_FILE',
      'Selected path is not a regular file',
      '選択されたパスは通常ファイルではありません',
    ],
    [
      'IMPORT_FILE_TOO_LARGE',
      'Import file exceeds the 100 MB limit',
      'インポートファイルがサイズ上限（100 MB）を超えています',
    ],
    [
      'IMPORT_READ_FAILED',
      'Failed to read import file',
      'インポートファイルの読み込みに失敗しました',
    ],
  ])(
    'エラーコード %s を日英 LocalizedError へ変換する',
    async (code, expectedEn, expectedJa) => {
      stubTauriInvoke(async () => {
        throw code
      })

      await expect(pickAndReadImportFile()).rejects.toSatisfy(
        (err: unknown) =>
          hasLocalizedText(err) &&
          resolveLocalizedErrorMessage(err, 'en') === expectedEn &&
          resolveLocalizedErrorMessage(err, 'ja') === expectedJa,
      )
    },
  )

  it('未知のエラーコードや一般例外は変換せずそのまま再 throw する', async () => {
    stubTauriInvoke(async () => {
      throw 'UNKNOWN_IMPORT_ERROR'
    })
    await expect(pickAndReadImportFile()).rejects.toBe('UNKNOWN_IMPORT_ERROR')

    const generic = new Error('unexpected ipc failure')
    stubTauriInvoke(async () => {
      throw generic
    })
    await expect(pickAndReadImportFile()).rejects.toBe(generic)
  })
})
