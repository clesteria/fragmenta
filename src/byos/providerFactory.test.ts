import { describe, expect, it } from 'vitest'
import { getDefaultByosConfig, type ByosConfig } from './config'
import { createRemoteStorageProvider } from './providerFactory'
import { GitLabStorageProvider } from './remoteStorage'
import { S3StorageProvider } from './s3Storage'
import { WebDavStorageProvider } from './webdavStorage'

function createConfig(provider: ByosConfig['provider']): ByosConfig {
  return {
    ...getDefaultByosConfig(),
    provider,
  }
}

describe('createRemoteStorageProvider', () => {
  it('provider="gitlab" の場合は GitLabStorageProvider を返す', () => {
    const provider = createRemoteStorageProvider(createConfig('gitlab'))
    expect(provider).toBeInstanceOf(GitLabStorageProvider)
  })

  it('provider="s3" の場合は S3StorageProvider を返す', () => {
    const provider = createRemoteStorageProvider(createConfig('s3'))
    expect(provider).toBeInstanceOf(S3StorageProvider)
  })

  it('provider="webdav" の場合は WebDavStorageProvider を返す', () => {
    const provider = createRemoteStorageProvider(createConfig('webdav'))
    expect(provider).toBeInstanceOf(WebDavStorageProvider)
  })
})
