export interface NotePermalinkParams {
  workspaceId?: string
  noteId: string
}

export interface PermalinkOptions {
  /** ワークスペース機能が有効か（false の場合は ws パラメータを省略・無視する） */
  workspacesEnabled?: boolean
}

const OAUTH_TRANSIENT_PARAMS = ['code', 'state', 'error', 'error_description']

/**
 * URL クエリ文字列にパーマリンク用パラメータが含まれるかを返す。
 * ワークスペース機能有効時は ws または note、無効時は note のみを検知する。
 */
export function hasNotePermalinkParams(
  search: string,
  options?: PermalinkOptions,
): boolean {
  const params = new URLSearchParams(search)
  if (options?.workspacesEnabled === false) {
    return params.has('note')
  }
  return params.has('ws') || params.has('note')
}

/**
 * URL クエリ文字列からパーマリンクパラメータ（ws・note）を解析する。
 * ワークスペース機能有効時は両方が揃っている場合のみ返し、無効時は note のみで返す。
 */
export function parseNotePermalinkSearch(
  search: string,
  options?: PermalinkOptions,
): NotePermalinkParams | null {
  const params = new URLSearchParams(search)
  const noteId = params.get('note')?.trim() ?? ''
  if (!noteId) {
    return null
  }
  if (options?.workspacesEnabled === false) {
    return { noteId }
  }
  const workspaceId = params.get('ws')?.trim() ?? ''
  if (!workspaceId) {
    return null
  }
  return { workspaceId, noteId }
}

/**
 * 現在の URL を基準に指定ワークスペース・付箋 UUID のパーマリンク URL を構築する。
 * OAuth コールバック用の一時パラメータは除外し、ワークスペース機能無効時は ws を省略する。
 */
export function buildNotePermalinkUrl(
  currentHref: string,
  params: NotePermalinkParams,
  options?: PermalinkOptions,
): string {
  const url = new URL(currentHref)
  for (const key of OAUTH_TRANSIENT_PARAMS) {
    url.searchParams.delete(key)
  }
  if (options?.workspacesEnabled !== false && params.workspaceId) {
    url.searchParams.set('ws', params.workspaceId)
  } else {
    url.searchParams.delete('ws')
  }
  url.searchParams.set('note', params.noteId)
  return url.toString()
}

/**
 * URL からパーマリンクパラメータ（ws・note）を除去した相対パス（pathname + search + hash）を返す。
 * 除去対象パラメータが存在しない場合は null を返す。
 */
export function stripNotePermalinkSearch(currentHref: string): string | null {
  const url = new URL(currentHref)
  if (!url.searchParams.has('ws') && !url.searchParams.has('note')) {
    return null
  }
  url.searchParams.delete('ws')
  url.searchParams.delete('note')
  return `${url.pathname}${url.search}${url.hash}`
}
