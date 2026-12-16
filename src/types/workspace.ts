import type { ByosConfig } from '../byos/config'
import type { ExportedNote } from '../domain/export'
import type { Deck, NoteSortBy, TagConfig } from './note'

/** ワークスペース用アイコン識別子 */
export type WorkspaceIconKey =
  | 'sticky-note'
  | 'book-open'
  | 'code'
  | 'lightbulb'
  | 'folder'
  | 'briefcase'
  | 'sparkles'
  | 'globe'
  | 'bookmark'
  | 'flask'
  | 'music'
  | 'home'

/** ワークスペース定義メタデータ */
export interface WorkspaceMeta {
  id: string
  name: string
  syncFilePath: string
  updatedAt: string
  /** 未設定時はデフォルトの sticky-note アイコンを使用 */
  icon?: WorkspaceIconKey | string
  /** ワークスペース単位の付箋作成日時表示フラグ（未指定時は VITE_SHOW_NOTE_DATE にフォールバック） */
  showNoteDate?: boolean
  /** ワークスペース単位の日付フォーマット（未指定時は VITE_NOTE_DATE_FORMAT にフォールバック） */
  noteDateFormat?: string
  /** ワークスペース単位の閲覧専用時標準ソート順（未指定時は VITE_READONLY_SORT_BY にフォールバック） */
  readOnlySortBy?: NoteSortBy
  /** ワークスペース単位の BYOS 接続設定（未指定時はローカルモードとして扱う） */
  byosConfig?: ByosConfig
}

/** リポジトリルートの workspaces.json 構造 */
export interface WorkspacesManifest {
  workspaces: WorkspaceMeta[]
}

/** 各ワークスペース実体ファイル (data/<id>.json) の構造 */
export interface WorkspaceDataFile {
  version: 2
  notes: ExportedNote[]
  tag_configs: TagConfig[]
  decks?: Deck[]
}
