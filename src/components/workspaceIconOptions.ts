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
  type LucideProps,
} from '@lucide/solid'
import type { Component } from 'solid-js'
import type { WorkspaceIconKey } from '../types'

export type LucideIconComponent = Component<LucideProps>

export interface WorkspaceIconOption {
  id: WorkspaceIconKey
  label: string
  ariaLabel: string
  Icon: LucideIconComponent
}

export const WORKSPACE_ICONS: WorkspaceIconOption[] = [
  {
    id: 'sticky-note',
    label: 'Card (default)',
    ariaLabel: 'Card (default)',
    Icon: StickyNote,
  },
  {
    id: 'book-open',
    label: 'Notes and documents',
    ariaLabel: 'Notes and documents',
    Icon: BookOpen,
  },
  {
    id: 'code',
    label: 'Development and code',
    ariaLabel: 'Development and code',
    Icon: Code2,
  },
  { id: 'lightbulb', label: 'Ideas', ariaLabel: 'Ideas', Icon: Lightbulb },
  { id: 'folder', label: 'Projects', ariaLabel: 'Projects', Icon: Folder },
  { id: 'briefcase', label: 'Work', ariaLabel: 'Work', Icon: Briefcase },
  {
    id: 'sparkles',
    label: 'Creative and planning',
    ariaLabel: 'Creative and planning',
    Icon: Sparkles,
  },
  {
    id: 'globe',
    label: 'Web and publishing',
    ariaLabel: 'Web and publishing',
    Icon: Globe,
  },
  {
    id: 'bookmark',
    label: 'Bookmarks',
    ariaLabel: 'Bookmarks',
    Icon: Bookmark,
  },
  {
    id: 'flask',
    label: 'Experiments and research',
    ariaLabel: 'Experiments and research',
    Icon: FlaskConical,
  },
  {
    id: 'music',
    label: 'Music and hobbies',
    ariaLabel: 'Music and hobbies',
    Icon: Music,
  },
  {
    id: 'home',
    label: 'Life and personal',
    ariaLabel: 'Life and personal',
    Icon: Home,
  },
]

const ICON_MAP = new Map<string, LucideIconComponent>(
  WORKSPACE_ICONS.map((item) => [item.id, item.Icon]),
)

export function getWorkspaceIconComponent(icon?: string): LucideIconComponent {
  if (!icon) return StickyNote
  return ICON_MAP.get(icon) ?? StickyNote
}
