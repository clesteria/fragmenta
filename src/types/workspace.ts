import type { ExportedNote } from '../domain/export'
import type { Deck, TagConfig } from './note'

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
