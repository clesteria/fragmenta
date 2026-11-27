import type { ByosConfig } from './config'
import {
  GitLabStorageProvider,
  type RemoteStorageProvider,
} from './remoteStorage'
import { S3StorageProvider } from './s3Storage'
import { WebDavStorageProvider } from './webdavStorage'

/**
 * ByosConfig のプロバイダ種別に応じた RemoteStorageProvider 実装を生成するファクトリ。
 */
export function createRemoteStorageProvider(
  config: ByosConfig,
): RemoteStorageProvider {
  switch (config.provider) {
    case 's3':
      return new S3StorageProvider(config)
    case 'webdav':
      return new WebDavStorageProvider(config)
    case 'gitlab':
    default:
      return new GitLabStorageProvider(config)
  }
}
