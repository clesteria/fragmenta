import { omit } from 'solid-js'
import type { JSX } from '@solidjs/web'

/** モーダル・フォーム内で共通利用するテキスト入力・セレクト欄の標準クラス */
export const FIELD_INPUT_CLASS =
  'w-full rounded-lg border border-th-border bg-th-surface px-2.5 py-1.5 text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none md:text-xs'

type FieldInputProps = JSX.InputHTMLAttributes<HTMLInputElement> & {
  class?: string
}

/**
 * 標準スタイルの 1 行テキスト入力欄。
 */
export function FieldInput(props: FieldInputProps) {
  const rest = omit(props, 'class')
  return (
    <input
      class={`${FIELD_INPUT_CLASS} ${props.class ?? ''}`.trim()}
      {...rest}
    />
  )
}
