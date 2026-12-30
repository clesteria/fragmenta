import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  DISCLAIMER_SECTIONS,
  STORAGE_LOCAL_NOTICES,
  STORAGE_REMOTE_NOTICES,
  getDisclaimerSections,
  getStorageLocalNotices,
} from './disclaimer'

describe('disclaimer constants', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })
  it('必要な免責事項セクションが重複ない ID と日英本文付きで定義されている', () => {
    expect(DISCLAIMER_SECTIONS.map((s) => s.id)).toEqual([
      'data-and-as-is',
      'usage-responsibility',
      'no-migration-guarantee',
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

  it('デスクトップ向け免責事項ではローカル保存先表現がアプリデータ領域に切り替わる', () => {
    const webSections = getDisclaimerSections()
    vi.stubEnv('VITE_TAURI', 'true')
    const desktopSections = getDisclaimerSections()

    expect(desktopSections.map((s) => s.id)).toEqual(
      webSections.map((s) => s.id),
    )

    const webMigration = webSections.find(
      (s) => s.id === 'no-migration-guarantee',
    )
    const desktopMigration = desktopSections.find(
      (s) => s.id === 'no-migration-guarantee',
    )
    expect(webMigration?.paragraphs[0].en).toContain('localStorage / IndexedDB')
    expect(desktopMigration?.paragraphs[0].en).toContain(
      'local app data directory',
    )
    expect(desktopMigration?.paragraphs[0].ja).toContain(
      'ローカルのアプリデータ領域',
    )
  })

  it('保存先別の注意書きが Web・デスクトップ双方で日英定義されている', () => {
    expect(getStorageLocalNotices()).toEqual(STORAGE_LOCAL_NOTICES)
    vi.stubEnv('VITE_TAURI', 'true')
    const desktopLocalNotices = getStorageLocalNotices()
    expect(desktopLocalNotices.length).toBeGreaterThan(0)
    expect(desktopLocalNotices[0].en).toContain('local app data directory')
    expect(desktopLocalNotices[0].ja).toContain('ローカルのアプリデータ領域')

    expect(STORAGE_LOCAL_NOTICES.length).toBeGreaterThan(0)
    expect(STORAGE_REMOTE_NOTICES.length).toBeGreaterThan(0)
    for (const notice of [
      ...STORAGE_LOCAL_NOTICES,
      ...desktopLocalNotices,
      ...STORAGE_REMOTE_NOTICES,
    ]) {
      expect(notice.en.trim().length).toBeGreaterThan(0)
      expect(notice.ja.trim().length).toBeGreaterThan(0)
    }
  })
})
