import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveLocalizedErrorMessage } from '../domain'
import { getLocalDefaultByosConfig, type ByosConfig } from './config'
import {
  buildS3LogoutConfigPatch,
  buildS3PublicAccessError,
  getS3FieldPresentation,
  normalizeS3ConfigForPlatform,
  shouldHandleRedirectAuthCallback,
  supportsPublicReadOnlyAuthModal,
  supportsS3PublicUrl,
} from './platformPolicy'

function makeS3Config(overrides?: Partial<ByosConfig>): ByosConfig {
  return {
    ...getLocalDefaultByosConfig(),
    mode: 'remote',
    provider: 's3',
    s3Endpoint: 'https://s3.example.com',
    s3Bucket: 'test-bucket',
    s3PublicUrl: 'https://pub.example.com',
    s3AccessKeyId: 'ak',
    s3SecretAccessKey: 'sk',
    ...overrides,
  }
}

describe('platformPolicy', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
  })

  describe('Web (VITE_TAURI !== "true")', () => {
    it('normalizeS3ConfigForPlatform は s3 でも config をそのまま返す', () => {
      const config = makeS3Config()
      expect(normalizeS3ConfigForPlatform(config)).toBe(config)
    })

    it('supportsS3PublicUrl は true を返す', () => {
      expect(supportsS3PublicUrl()).toBe(true)
    })

    it('buildS3LogoutConfigPatch は provider に関わらずキーのみクリアする', () => {
      expect(buildS3LogoutConfigPatch('s3')).toEqual({
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
      })
      expect(buildS3LogoutConfigPatch('gitlab')).toEqual({
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
      })
    })

    it('buildS3PublicAccessError は CORS 表記と cause を保持したエラーを返す', () => {
      const cause = new TypeError('Failed to fetch')
      const err = buildS3PublicAccessError(cause)
      expect(err.cause).toBe(cause)
      expect(resolveLocalizedErrorMessage(err, 'en')).toContain(
        'Public Read / CORS',
      )
      expect(resolveLocalizedErrorMessage(err, 'ja')).toContain(
        'Public Read / CORS',
      )
    })

    it('getS3FieldPresentation は Public read URL 表示と read-only 表記を返す', () => {
      expect(getS3FieldPresentation()).toEqual({
        showPublicReadUrl: true,
        accessKeyLabel: 'Access Key ID (edit only)',
        accessKeyPlaceholder: 'Leave empty for public read-only',
        secretKeyLabel: 'Secret Access Key (edit only)',
        unsetAuthStatusLabel: 'Not set (public read-only)',
      })
    })

    it('supportsPublicReadOnlyAuthModal と shouldHandleRedirectAuthCallback は true を返す', () => {
      expect(supportsPublicReadOnlyAuthModal()).toBe(true)
      expect(shouldHandleRedirectAuthCallback()).toBe(true)
    })
  })

  describe('Tauri (VITE_TAURI === "true")', () => {
    it('normalizeS3ConfigForPlatform は provider === "s3" のみ s3PublicUrl を空文字にする', () => {
      vi.stubEnv('VITE_TAURI', 'true')
      const s3Config = makeS3Config()
      expect(normalizeS3ConfigForPlatform(s3Config)).toEqual({
        ...s3Config,
        s3PublicUrl: '',
      })

      const gitlabConfig = makeS3Config({ provider: 'gitlab' })
      expect(normalizeS3ConfigForPlatform(gitlabConfig)).toBe(gitlabConfig)
    })

    it('supportsS3PublicUrl は false を返す', () => {
      vi.stubEnv('VITE_TAURI', 'true')
      expect(supportsS3PublicUrl()).toBe(false)
    })

    it('buildS3LogoutConfigPatch は s3 のみ mode: local を含め、他はキーのみクリアする', () => {
      vi.stubEnv('VITE_TAURI', 'true')
      expect(buildS3LogoutConfigPatch('s3')).toEqual({
        mode: 'local',
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
      })
      expect(buildS3LogoutConfigPatch('gitlab')).toEqual({
        s3AccessKeyId: '',
        s3SecretAccessKey: '',
      })
    })

    it('buildS3PublicAccessError は CORS 表記を含まず cause を保持したエラーを返す', () => {
      vi.stubEnv('VITE_TAURI', 'true')
      const cause = new Error('network error')
      const err = buildS3PublicAccessError(cause)
      expect(err.cause).toBe(cause)
      expect(resolveLocalizedErrorMessage(err, 'en')).not.toContain('CORS')
      expect(resolveLocalizedErrorMessage(err, 'ja')).not.toContain('CORS')
    })

    it('getS3FieldPresentation は Public read URL 非表示と keys required 表記を返す', () => {
      vi.stubEnv('VITE_TAURI', 'true')
      expect(getS3FieldPresentation()).toEqual({
        showPublicReadUrl: false,
        accessKeyLabel: 'Access Key ID',
        accessKeyPlaceholder: 'Access Key ID',
        secretKeyLabel: 'Secret Access Key',
        unsetAuthStatusLabel: 'Not set (keys required)',
      })
    })

    it('supportsPublicReadOnlyAuthModal と shouldHandleRedirectAuthCallback は false を返す', () => {
      vi.stubEnv('VITE_TAURI', 'true')
      expect(supportsPublicReadOnlyAuthModal()).toBe(false)
      expect(shouldHandleRedirectAuthCallback()).toBe(false)
    })
  })
})
