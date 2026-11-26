import { describe, expect, it } from 'vitest'
import { DISCLAIMER_SECTIONS } from './disclaimer'

describe('DISCLAIMER_SECTIONS', () => {
  it('必要な免責事項3セクションが重複ない ID と本文付きで定義されている', () => {
    expect(DISCLAIMER_SECTIONS.map((s) => s.id)).toEqual([
      'external-storage',
      'credentials-and-visibility',
      'data-and-as-is',
    ])

    for (const section of DISCLAIMER_SECTIONS) {
      expect(section.title.trim().length).toBeGreaterThan(0)
      expect(section.paragraphs.length).toBeGreaterThan(0)
      for (const p of section.paragraphs) {
        expect(p.trim().length).toBeGreaterThan(0)
      }
    }
  })
})
