import { Tag, type LucideProps } from 'lucide-solid'
import { splitProps } from 'solid-js'

/**
 * 右肩上がりに反転した共通タグ（荷札）アイコン。
 */
export function TagIcon(props: LucideProps) {
  const [local, rest] = splitProps(props, ['class'])
  return (
    <Tag
      {...rest}
      class={local.class ? `-scale-x-100 ${local.class}` : '-scale-x-100'}
    />
  )
}
