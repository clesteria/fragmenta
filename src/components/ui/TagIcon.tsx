import { Tag, type LucideProps } from 'lucide-react'

/**
 * 右肩上がりに反転した共通タグ（荷札）アイコン。
 */
export function TagIcon({ className, ...props }: LucideProps) {
  return (
    <Tag
      {...props}
      className={className ? `-scale-x-100 ${className}` : '-scale-x-100'}
    />
  )
}
