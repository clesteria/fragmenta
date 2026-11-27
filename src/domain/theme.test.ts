import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import vm from 'node:vm'
import { describe, expect, it } from 'vitest'
import { getContrastForeground, isDarkHex, parseBase16Scheme } from './theme'

const SAMPLE_YAML = `
scheme: "Nord"
author: "arcticicestudio"
base00: "2E3440"
base01: "3B4252"
base02: "434C5E"
base03: "4C566A"
base04: "D8DEE9"
base05: "E5E9F0"
base06: "ECEFF4"
base07: "8FBCBB"
base08: "BF616A"
base09: "D08770"
base0A: "EBCB8B"
base0B: "A3BE8C"
base0C: "88C0D0"
base0D: "81A1C1"
base0E: "B48EAD"
base0F: "5E81AC"
`

describe('parseBase16Scheme', () => {
  it('Base16 YAML 形式のテキストから16色とメタ情報を解析できる', () => {
    const parsed = parseBase16Scheme(SAMPLE_YAML)
    expect(parsed.scheme).toBe('Nord')
    expect(parsed.author).toBe('arcticicestudio')
    expect(parsed.base00).toBe('#2e3440')
    expect(parsed.base0A).toBe('#ebcb8b')
    expect(parsed.base0F).toBe('#5e81ac')
  })

  it('フラット JSON および colors ネスト JSON の双方を解析できる', () => {
    const flatJson = JSON.stringify({
      scheme: 'TestLight',
      base00: '#fafafa',
      base01: '#f0f0f1',
      base02: '#e5e5e6',
      base03: '#a0a1a7',
      base04: '#696c77',
      base05: '#383a42',
      base06: '#202227',
      base07: '#090a0b',
      base08: '#ca1243',
      base09: '#d75f00',
      base0A: '#c18401',
      base0B: '#50a14f',
      base0C: '#0184bc',
      base0D: '#4078f2',
      base0E: '#a626a4',
      base0F: '#986801',
    })
    const parsedFlat = parseBase16Scheme(flatJson)
    expect(parsedFlat.scheme).toBe('TestLight')
    expect(parsedFlat.base0D).toBe('#4078f2')

    const nestedJson = JSON.stringify({
      name: 'NestedTheme',
      colors: JSON.parse(flatJson),
    })
    const parsedNested = parseBase16Scheme(nestedJson)
    expect(parsedNested.scheme).toBe('TestLight')
    expect(parsedNested.base08).toBe('#ca1243')
  })

  it('必須キー不足や不正な値の場合はエラーを送出する', () => {
    expect(() => parseBase16Scheme('')).toThrow()
    expect(() => parseBase16Scheme('{ invalid')).toThrow()
    expect(() =>
      parseBase16Scheme('scheme: "Broken"\nbase00: "#000000"'),
    ).toThrow()
  })
})

describe('luminance & contrast helpers', () => {
  it('暗色・明色の判定とコントラスト前景色を返す', () => {
    expect(isDarkHex('#282c34')).toBe(true)
    expect(isDarkHex('#fafafa')).toBe(false)
    expect(getContrastForeground('#4078f2')).toBe('#ffffff')
    expect(getContrastForeground('#ebcb8b')).toBe('#181a1f')
  })
})

describe('public/theme-init.js CSS validation', () => {
  const scriptCode = readFileSync(
    resolve(process.cwd(), 'public/theme-init.js'),
    'utf-8',
  )

  function runThemeInit(
    storageMap: Record<string, string>,
    prefersDark = false,
  ) {
    const props = new Map<string, string>()
    const classes = new Set<string>()
    const dataset: Record<string, string> = {}

    const sandbox = {
      localStorage: {
        getItem: (key: string) => storageMap[key] ?? null,
      },
      document: {
        documentElement: {
          style: {
            setProperty: (name: string, value: string) => {
              props.set(name, value)
            },
          },
          classList: {
            add: (cls: string) => classes.add(cls),
            toggle: (cls: string, force?: boolean) => {
              if (force) classes.add(cls)
              else classes.delete(cls)
            },
          },
          dataset,
        },
      },
      window: {
        matchMedia: () => ({ matches: prefersDark }),
      },
    }

    vm.runInNewContext(scriptCode, sandbox)
    return { props, classes, dataset }
  }

  it('16進6桁カラーを #付き小文字へ正規化して適用し、不正な CSS 値を無視する', () => {
    const { props, dataset } = runThemeInit({
      fragmenta_theme_v1: 'custom',
      fragmenta_custom_theme_v1: JSON.stringify({
        base00: '2E3440',
        base01: '#3B4252',
        base02: 'red; background: url(https://evil.example)',
        base0D: '81A1C1',
        base0A: 'invalid-color',
      }),
    })

    expect(props.get('--b16-00')).toBe('#2e3440')
    expect(props.get('--b16-01')).toBe('#3b4252')
    expect(props.has('--b16-02')).toBe(false)
    expect(props.get('--b16-0D')).toBe('#81a1c1')
    expect(props.get('--th-on-accent')).toBe('#181a1f')
    expect(props.has('--th-on-warning')).toBe(false)
    expect(dataset.themeCustom).toBe('true')
    expect(dataset.theme).toBe('dark')
  })

  it('base00 が不正値の場合はカスタムテーマをスキップして通常テーマへフォールバックする', () => {
    const { props, dataset, classes } = runThemeInit(
      {
        fragmenta_theme_v1: 'custom',
        fragmenta_custom_theme_v1: JSON.stringify({
          base00: 'url(javascript:alert(1))',
          base01: '#3B4252',
        }),
      },
      true,
    )

    expect(props.size).toBe(0)
    expect(dataset.themeCustom).toBeUndefined()
    expect(dataset.theme).toBe('dark')
    expect(classes.has('dark')).toBe(true)
  })
})
