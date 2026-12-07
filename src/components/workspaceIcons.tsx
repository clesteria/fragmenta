import { Dynamic } from 'solid-js/web'
import { getWorkspaceIconComponent } from './workspaceIconOptions'

export function WorkspaceIcon(props: { icon?: string; class?: string }) {
  return (
    <Dynamic
      component={getWorkspaceIconComponent(props.icon)}
      class={props.class ?? 'h-4 w-4'}
      aria-hidden="true"
    />
  )
}
