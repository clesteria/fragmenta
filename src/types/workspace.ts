import type { ByosConfig } from '../byos/config'
import type { ExportedNote } from '../domain/workspaceData'
import type { Deck, NoteSortBy } from './note'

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

/** ワークスペース用アクセントカラー識別子 */
export type AccentColor = 'red' | 'amber' | 'green' | 'blue' | 'purple' | 'gray'

/** ワークスペース定義メタデータ */
export interface WorkspaceMeta {
  id: string
  name: string
  syncFilePath: string
  updatedAt: string
  /** 未設定時はデフォルトの sticky-note アイコンを使用 */
  icon?: WorkspaceIconKey | string
  /** 未設定時はデフォルトの red アクセントを使用 */
  accent?: AccentColor
  /** ワークスペース単位の付箋作成日時表示フラグ（未指定時は VITE_SHOW_NOTE_DATE にフォールバック） */
  showNoteDate?: boolean
  /** ワークスペース単位の日付フォーマット（未指定時は VITE_NOTE_DATE_FORMAT にフォールバック） */
  noteDateFormat?: string
  /** ワークスペース単位のフォーカスビュー日付フォーマット（未指定時は VITE_FOCUS_NOTE_DATE_FORMAT にフォールバック） */
  focusNoteDateFormat?: string
  /** ワークスペース単位の閲覧専用時標準ソート順（未指定時は VITE_READONLY_SORT_BY にフォールバック） */
  readOnlySortBy?: NoteSortBy
  /** ワークスペース単位の BYOS 接続設定（未指定時はローカルモードとして扱う） */
  byosConfig?: ByosConfig
  /** リモート実体ファイルからワークスペースメタ情報を同期済みか */
  remoteMetaSynced?: boolean
}

/** リモート実体ファイル (notes.json) に同梱するワークスペース自身のメタ情報（接続設定は除外） */
export interface WorkspaceRemoteMeta {
  id: string
  name: string
  icon?: WorkspaceIconKey | string
  accent?: AccentColor
  showNoteDate?: boolean
  noteDateFormat?: string
  focusNoteDateFormat?: string
  readOnlySortBy?: NoteSortBy
}

/** 各ワークスペース実体ファイル (<workspace_id>/notes.json) の構造 */
export interface WorkspaceDataFile {
  version: 3
  workspace?: WorkspaceRemoteMeta
  notes: ExportedNote[]
  decks?: Deck[]
}
