import { invokeTauri, uint8ArrayToBase64 } from './runtime'

function triggerBrowserDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * 単体エクスポートファイルを保存する。
 * Web 版は <a download>、Tauri 実行時はファイル保存ダイアログ＋Rust 側書き込みへ切り替える。
 */
export async function saveExportFile(
  blob: Blob,
  filename: string,
): Promise<boolean> {
  if (import.meta.env.VITE_TAURI !== 'true') {
    triggerBrowserDownload(blob, filename)
    return true
  }
  const selectedPath = await invokeTauri<string | null>('plugin:dialog|save', {
    options: {
      defaultPath: filename,
      filters: [{ name: 'Fragmenta Export', extensions: ['gz', 'json'] }],
    },
  })
  if (!selectedPath) {
    return false
  }
  const buffer = await blob.arrayBuffer()
  await invokeTauri<void>('export_write_file', {
    path: selectedPath,
    dataBase64: uint8ArrayToBase64(new Uint8Array(buffer)),
  })
  return true
}

/**
 * 全ワークスペース一括エクスポートファイルを保存する。
 * Web 版は従来の順次 <a download>、Tauri 実行時はフォルダ選択ダイアログ 1 回で一括書き出しする。
 */
export async function saveExportFilesBatch(
  files: Array<{ workspaceId: string; blob: Blob }>,
  dateStamp: string,
): Promise<boolean> {
  if (import.meta.env.VITE_TAURI !== 'true') {
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i]
      triggerBrowserDownload(
        file.blob,
        `fragmenta-${file.workspaceId}-${dateStamp}.json.gz`,
      )
      if (i < files.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 250))
      }
    }
    return true
  }

  const selectedDir = await invokeTauri<string | null>('plugin:dialog|open', {
    options: {
      directory: true,
      multiple: false,
    },
  })
  if (!selectedDir || typeof selectedDir !== 'string') {
    return false
  }
  const payloads = await Promise.all(
    files.map(async (file) => {
      const buffer = await file.blob.arrayBuffer()
      return {
        fileName: `fragmenta-${file.workspaceId}-${dateStamp}.json.gz`,
        dataBase64: uint8ArrayToBase64(new Uint8Array(buffer)),
      }
    }),
  )
  await invokeTauri<void>('export_write_files_to_dir', {
    dirPath: selectedDir,
    files: payloads,
  })
  return true
}
