import { Tag, type LucideProps } from 'lucide-solid'
import { splitProps } from 'solid-js'

/**
 * 右肩上がりに反転した共通タグ（荷札）アイコン。
 */
export function TagIcon(
  props: LucideProps & { className?: string },
) {
  const [local, rest] = splitProps(props, ['class', 'className'])
  const cls = () => local.className ?? local.class
  return (
    <Tag
      {...rest}
      class={cls() ? `-scale-x-100 ${cls()}` : '-scale-x-100'}
    />
  )
}
