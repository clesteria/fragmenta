import { Tag, type LucideProps } from '@lucide/solid'
import { omit } from 'solid-js'

/**
 * 右肩上がりに反転した共通タグ（荷札）アイコン。
 */
export function TagIcon(props: LucideProps) {
  const rest = omit(props, 'class')
  return (
    <Tag
      {...rest}
      class={props.class ? `-scale-x-100 ${props.class}` : '-scale-x-100'}
    />
  )
}
