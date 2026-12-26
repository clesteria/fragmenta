import { createEffect, type Accessor } from 'solid-js'
import type { ByosConfig } from '../byos'
import { shouldShowNotesLoading } from '../components/layout/loadingStateUtils'
import {
  getLocalizedText,
  type Locale,
  type LocalizedText,
} from '../domain/i18n'
import { collectOrphanedImages } from '../repositories'
import type { ImageStore } from '../storage/imageStore'
import type { SnapshotStore } from '../storage/snapshotStore'
import type { PushPersistentNotificationOptions } from '../stores/notificationsStore'
import type { WorkspaceMeta } from '../types'
import { useStartupTimeout } from './useStartupTimeout'

export interface UseAppLifecycleOptions {
  publicEnvWarning?: LocalizedText | null
  locale: Accessor<Locale>
  pushPersistentNotification: (input: PushPersistentNotificationOptions) => void
  isResolvingPermalink: Accessor<boolean>
  shouldWaitForPublicMetaBeforeReveal: Accessor<boolean>
  hasResolvedRemoteMeta: Accessor<boolean>
  isCurrentRepositoryLoaded: Accessor<boolean>
  isLoading: Accessor<boolean>
  isSyncing: Accessor<boolean>
  isLoadingWorkspaces: Accessor<boolean>
  notesCount: Accessor<number>
  imageStore: ImageStore
  snapshotStore: SnapshotStore
  workspaces: Accessor<WorkspaceMeta[]>
  activeWorkspace: Accessor<WorkspaceMeta | undefined>
  activeWorkspaceId: Accessor<string>
  byosConfig: Accessor<ByosConfig>
  appTitle?: string
}

/**
 * 環境設定警告の通知・起動ローディング判定・初回孤立画像 GC・ドキュメントタイトル同期を管理するフック。
 */
export function useAppLifecycle(options: UseAppLifecycleOptions) {
  if (options.publicEnvWarning) {
    const warningText = options.publicEnvWarning
    createEffect(options.locale, (locale) => {
      options.pushPersistentNotification({
        key: 'public-env-config-warning',
        variant: 'warning',
        message: getLocalizedText(locale, warningText),
      })
    })
  }

  const isStartupLoading = () =>
    options.isResolvingPermalink() ||
    (options.shouldWaitForPublicMetaBeforeReveal() &&
      !options.hasResolvedRemoteMeta() &&
      !options.isCurrentRepositoryLoaded()) ||
    shouldShowNotesLoading(
      options.isLoading(),
      options.isSyncing(),
      options.isLoadingWorkspaces(),
      options.notesCount(),
    )

  const { isTimedOut: isStartupTimedOut, retryTimeout: retryStartupTimeout } =
    useStartupTimeout({
      isLoading: isStartupLoading,
    })

  let hasRunStartupImageGc = false

  createEffect(
    () => !options.isLoadingWorkspaces() && options.isCurrentRepositoryLoaded(),
    (ready) => {
      if (hasRunStartupImageGc || !ready) return
      hasRunStartupImageGc = true
      void collectOrphanedImages({
        imageStore: options.imageStore,
        workspaces: options.workspaces(),
        activeWorkspaceId: options.activeWorkspaceId(),
        byosConfig: options.byosConfig(),
        snapshotStore: options.snapshotStore,
      }).catch(() => undefined)
    },
  )

  createEffect(
    () => {
      const appTitle =
        options.appTitle ?? (import.meta.env.VITE_APP_TITLE || 'fragmenta')
      const workspaceName = options.activeWorkspace()?.name?.trim()
      return workspaceName ? `${workspaceName} | ${appTitle}` : appTitle
    },
    (title) => {
      document.title = title
    },
  )

  return {
    isStartupLoading,
    isStartupTimedOut,
    retryStartupTimeout,
  }
}
