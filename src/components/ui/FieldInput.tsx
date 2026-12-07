import { splitProps, type JSX } from 'solid-js'

/** モーダル・フォーム内で共通利用するテキスト入力・セレクト欄の標準クラス */
export const FIELD_INPUT_CLASS =
  'w-full rounded-lg border border-th-border bg-th-surface px-2.5 py-1.5 text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none md:text-xs'

type FieldInputProps = JSX.InputHTMLAttributes<HTMLInputElement> & {
  className?: string
}

/**
 * 標準スタイルの 1 行テキスト入力欄。
 */
export function FieldInput(props: FieldInputProps) {
  const [local, rest] = splitProps(props, ['class', 'className'])
  return (
    <input
      class={`${FIELD_INPUT_CLASS} ${local.className ?? local.class ?? ''}`.trim()}
      {...rest}
    />
  )
}

type FieldSelectProps = JSX.SelectHTMLAttributes<HTMLSelectElement> & {
  className?: string
}

/**
 * 標準スタイルのセレクトボックス。
 */
export function FieldSelect(props: FieldSelectProps) {
  const [local, rest] = splitProps(props, ['class', 'className'])
  return (
    <select
      class={`${FIELD_INPUT_CLASS} ${local.className ?? local.class ?? ''}`.trim()}
      {...rest}
    />
  )
}
