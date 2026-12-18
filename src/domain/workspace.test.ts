import { describe, expect, it } from 'vitest'
import {
  buildWorkspaceFilePath,
  generateWorkspaceId,
  validateWorkspaceId,
} from './workspace'

describe('workspace domain', () => {
  it('有効なワークスペース ID を許可し、不正な文字・長さ超過・予約語・重複を拒否する', () => {
    expect(validateWorkspaceId('a', ['default'])).toBeNull()
    expect(validateWorkspaceId('creative01ws', ['default'])).toBeNull()
    expect(validateWorkspaceId('default', ['default'], 'default')).toBeNull()

    expect(validateWorkspaceId('', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('con', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('Creative01', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('ws-guide', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('ws_guide', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('1234567890123', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('../secret', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('日本語', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('a/b', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('default', ['default'])).not.toBeNull()
  })

  it('ID から <id>/notes.json 形式のファイルパスを生成する', () => {
    expect(buildWorkspaceFilePath('ws123')).toBe('ws123/notes.json')
  })

  it('generateWorkspaceId で 12 文字の小文字英数字 ID を生成する', () => {
    const id1 = generateWorkspaceId()
    const id2 = generateWorkspaceId()
    expect(id1).toMatch(/^[0-9a-z]{12}$/)
    expect(id2).toMatch(/^[0-9a-z]{12}$/)
    expect(id1).not.toBe(id2)
  })
})
