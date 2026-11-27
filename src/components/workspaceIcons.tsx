import { getWorkspaceIconComponent } from './workspaceIconOptions'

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
