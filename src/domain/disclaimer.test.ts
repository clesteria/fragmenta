import { describe, expect, it } from 'vitest'
import {
  DISCLAIMER_SECTIONS,
  STORAGE_LOCAL_NOTICES,
  STORAGE_REMOTE_NOTICES,
} from './disclaimer'

describe('disclaimer constants', () => {
  it('必要な免責事項セクションが重複ない ID と日英本文付きで定義されている', () => {
    expect(DISCLAIMER_SECTIONS.map((s) => s.id)).toEqual([
      'data-and-as-is',
      'usage-responsibility',
    ])

    for (const section of DISCLAIMER_SECTIONS) {
      expect(section.title.en.trim().length).toBeGreaterThan(0)
      expect(section.title.ja.trim().length).toBeGreaterThan(0)
      expect(section.paragraphs.length).toBeGreaterThan(0)
      for (const p of section.paragraphs) {
        expect(p.en.trim().length).toBeGreaterThan(0)
        expect(p.ja.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('保存先別の注意書きが空でなく日英で定義されている', () => {
    expect(STORAGE_LOCAL_NOTICES.length).toBeGreaterThan(0)
    expect(STORAGE_REMOTE_NOTICES.length).toBeGreaterThan(0)
    for (const notice of [
      ...STORAGE_LOCAL_NOTICES,
      ...STORAGE_REMOTE_NOTICES,
    ]) {
      expect(notice.en.trim().length).toBeGreaterThan(0)
      expect(notice.ja.trim().length).toBeGreaterThan(0)
    }
  })
})
