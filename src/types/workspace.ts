import type { ExportedNote } from '../domain/export'
import type { TagConfig } from './note'

/** ワークスペース定義メタデータ */
export interface WorkspaceMeta {
  id: string
  name: string
  syncFilePath: string
  updatedAt: string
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
}
