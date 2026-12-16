import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from './config'
import {
  clearReusableS3Credentials,
  resolveReusableS3Credentials,
  saveReusableS3Credentials,
} from './s3Credentials'

function installMockLocalStorage() {
  const store = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
    removeItem: (key: string) => {
      store.delete(key)
    },
  })
  return store
}

function createS3Config(overrides: Partial<ByosConfig> = {}): ByosConfig {
  return {
    ...getDefaultByosConfig(),
    mode: 'remote',
    provider: 's3',
    s3Endpoint: 'https://s3.example.com',
    s3Bucket: 'bucket-a',
    s3AccessKeyId: '',
    s3SecretAccessKey: '',
    ...overrides,
  }
}

describe('s3Credentials', () => {
  beforeEach(() => {
    installMockLocalStorage()
  })

  it('同一エンドポイント・アクセスキーの別バケット間でシークレットキーを再利用する', () => {
    const source = createS3Config({
      s3Bucket: 'bucket-a',
      s3AccessKeyId: 'AKIA_SHARED',
      s3SecretAccessKey: 'SECRET_SHARED',
    })
    saveReusableS3Credentials(source)

    const target = createS3Config({
      s3Bucket: 'bucket-b',
      s3AccessKeyId: 'AKIA_SHARED',
      s3SecretAccessKey: '',
    })
    const resolved = resolveReusableS3Credentials(target)
    expect(resolved.s3AccessKeyId).toBe('AKIA_SHARED')
    expect(resolved.s3SecretAccessKey).toBe('SECRET_SHARED')
  })

  it('同一エンドポイント・バケットの空欄設定にも保存済みキーを補完し、クリアで削除される', () => {
    const source = createS3Config({
      s3Bucket: 'bucket-a',
      s3AccessKeyId: 'AKIA_BUCKET',
      s3SecretAccessKey: 'SECRET_BUCKET',
    })
    saveReusableS3Credentials(source)

    const emptyTarget = createS3Config({
      s3Bucket: 'bucket-a',
    })
    const resolved = resolveReusableS3Credentials(emptyTarget)
    expect(resolved.s3AccessKeyId).toBe('AKIA_BUCKET')
    expect(resolved.s3SecretAccessKey).toBe('SECRET_BUCKET')

    clearReusableS3Credentials(source)
    const afterClear = resolveReusableS3Credentials(emptyTarget)
    expect(afterClear.s3AccessKeyId).toBe('')
    expect(afterClear.s3SecretAccessKey).toBe('')
  })
})
