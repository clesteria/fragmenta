import { describe, expect, it } from 'vitest'
import {
  buildWorkspaceFilePath,
  validateWorkspaceId,
} from './workspace'

describe('workspace domain', () => {
  it('有効なワークスペース ID を許可し、不正な文字や重複を拒否する', () => {
    expect(validateWorkspaceId('creative_01-memo', ['default'])).toBeNull()
    expect(validateWorkspaceId('default', ['default'], 'default')).toBeNull()

    expect(validateWorkspaceId('', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('../secret', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('日本語', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('a/b', ['default'])).not.toBeNull()
    expect(validateWorkspaceId('default', ['default'])).not.toBeNull()
  })

  it('ID から data/<id>.json 形式のファイルパスを生成する', () => {
    expect(buildWorkspaceFilePath('ws-123')).toBe('data/ws-123.json')
  })
})
