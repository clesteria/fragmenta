import type { ByosConfig } from './config'
import { GitLabStorageProvider, type RemoteStorageProvider } from './remoteStorage'

/**
 * ByosConfig のプロバイダ種別に応じた RemoteStorageProvider 実装を生成するファクトリ。
 */
export function createRemoteStorageProvider(
  config: ByosConfig,
): RemoteStorageProvider {
  switch (config.provider) {
    case 'gitlab':
    default:
      return new GitLabStorageProvider(config)
  }
}
