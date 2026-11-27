import {
  BookOpen,
  Bookmark,
  Briefcase,
  Code2,
  FlaskConical,
  Folder,
  Globe,
  Home,
  Lightbulb,
  Music,
  Sparkles,
  StickyNote,
  type LucideIcon,
} from 'lucide-react'
import type { WorkspaceIconKey } from '../types'

export interface WorkspaceIconOption {
  id: WorkspaceIconKey
  label: string
  Icon: LucideIcon
}

export const WORKSPACE_ICONS: WorkspaceIconOption[] = [
  { id: 'sticky-note', label: '付箋（標準）', Icon: StickyNote },
  { id: 'book-open', label: 'ノート・資料', Icon: BookOpen },
  { id: 'code', label: '開発・コード', Icon: Code2 },
  { id: 'lightbulb', label: 'アイデア', Icon: Lightbulb },
  { id: 'folder', label: 'プロジェクト', Icon: Folder },
  { id: 'briefcase', label: '仕事', Icon: Briefcase },
  { id: 'sparkles', label: '創作・企画', Icon: Sparkles },
  { id: 'globe', label: 'Web・公開', Icon: Globe },
  { id: 'bookmark', label: 'ブックマーク', Icon: Bookmark },
  { id: 'flask', label: '実験・研究', Icon: FlaskConical },
  { id: 'music', label: '音楽・趣味', Icon: Music },
  { id: 'home', label: '生活・個人', Icon: Home },
]

const ICON_MAP = new Map<string, LucideIcon>(
  WORKSPACE_ICONS.map((item) => [item.id, item.Icon]),
)

export function getWorkspaceIconComponent(icon?: string): LucideIcon {
  if (!icon) return StickyNote
  return ICON_MAP.get(icon) ?? StickyNote
}

export function WorkspaceIcon({
  icon,
  className = 'h-4 w-4',
}: {
  icon?: string
  className?: string
}) {
  const Icon = getWorkspaceIconComponent(icon)
  return <Icon className={className} aria-hidden="true" />
}
