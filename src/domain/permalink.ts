export interface NotePermalinkParams {
  workspaceId: string
  noteId: string
}

const OAUTH_TRANSIENT_PARAMS = ['code', 'state', 'error', 'error_description']

/**
 * URL クエリ文字列にパーマリンク用パラメータ（ws または note）が含まれるかを返す。
 */
export function hasNotePermalinkParams(search: string): boolean {
  const params = new URLSearchParams(search)
  return params.has('ws') || params.has('note')
}

/**
 * URL クエリ文字列からパーマリンクパラメータ（ws・note）を解析する。
 * 両方が非空文字列として揃っている場合のみ結果を返し、不足時は null を返す。
 */
export function parseNotePermalinkSearch(
  search: string,
): NotePermalinkParams | null {
  const params = new URLSearchParams(search)
  const workspaceId = params.get('ws')?.trim() ?? ''
  const noteId = params.get('note')?.trim() ?? ''
  if (!workspaceId || !noteId) {
    return null
  }
  return { workspaceId, noteId }
}

/**
 * 現在の URL を基準に指定ワークスペース・付箋 UUID のパーマリンク URL を構築する。
 * OAuth コールバック用の一時パラメータは除外する。
 */
export function buildNotePermalinkUrl(
  currentHref: string,
  params: NotePermalinkParams,
): string {
  const url = new URL(currentHref)
  for (const key of OAUTH_TRANSIENT_PARAMS) {
    url.searchParams.delete(key)
  }
  url.searchParams.set('ws', params.workspaceId)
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
