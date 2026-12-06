import type { InputHTMLAttributes, SelectHTMLAttributes } from 'react'

/** モーダル・フォーム内で共通利用するテキスト入力・セレクト欄の標準クラス */
export const FIELD_INPUT_CLASS =
  'w-full rounded-lg border border-th-border bg-th-surface px-2.5 py-1.5 text-base text-th-text placeholder:text-th-text-subtle focus:border-th-accent focus:outline-none md:text-xs'

/**
 * 標準スタイルの 1 行テキスト入力欄。
 */
export function FieldInput({
  className = '',
  ...rest
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input className={`${FIELD_INPUT_CLASS} ${className}`.trim()} {...rest} />
  )
}

/**
 * 標準スタイルのセレクトボックス。
 */
export function FieldSelect({
  className = '',
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${FIELD_INPUT_CLASS} ${className}`.trim()} {...rest} />
  )
}
