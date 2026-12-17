import type { ByosConfig } from '../byos'

export interface ResolveAppModeInput {
  /** ビルド時環境変数による公開ワークスペース設定が存在するか */
  hasPublicEnvConfig: boolean
  /** ビルド時環境変数 VITE_ENABLE_WORKSPACES が有効か（'false' 以外で true） */
  workspacesEnabled: boolean
  /** ビルド時環境変数 VITE_ENABLE_SHARE_LINK === 'true' か */
  shareLinkEnabled: boolean
  /** アクティブワークスペースの BYOS モード */
  byosMode: ByosConfig['mode']
  /** アクティブワークスペースがリモート認証済みか */
  isAuthenticated: boolean
  /** 公開ワークスペースでの認証が成立しているか */
  isPublicWorkspaceAuthenticated: boolean
}

export interface AppModeState {
  /** 公開モードビルドか */
  isPublicMode: boolean
  /** 閲覧専用状態か（リモートかつ未認証） */
  isReadOnly: boolean
  /** 編集操作が可能か */
  canWrite: boolean
  /** ワークスペースの切り替え UI を表示・利用可能か */
  canSwitchWorkspaces: boolean
  /** ワークスペースの作成・編集モーダル等の管理操作が可能か */
  canManageWorkspaces: boolean
  /** 単一の公開ワークスペースへ表示を絞り込むべきか */
  restrictToPublicWorkspace: boolean
  /** パーマリンクで ws パラメータを扱うか */
  allowWorkspacePermalinkParam: boolean
  /** 共有リンク機能が有効か */
  canUseShareLink: boolean
  /** 起動時に公開ワークスペースのリモートメタ情報解決を待つべきか */
  shouldWaitForPublicMetaBeforeReveal: boolean
}

/**
 * ビルド時設定と動的認証状態からアプリケーションの操作・表示モードを一元的に導出する。
 */
export function resolveAppMode(input: ResolveAppModeInput): AppModeState {
  const isPublicMode = input.hasPublicEnvConfig
  const isReadOnly = input.byosMode === 'remote' && !input.isAuthenticated
  const canWrite = !isReadOnly
  const restrictToPublicWorkspace =
    input.hasPublicEnvConfig &&
    !input.workspacesEnabled &&
    !input.isPublicWorkspaceAuthenticated
  const canSwitchWorkspaces =
    input.workspacesEnabled || input.isPublicWorkspaceAuthenticated
  const canManageWorkspaces = canWrite && canSwitchWorkspaces

  return {
    isPublicMode,
    isReadOnly,
    canWrite,
    canSwitchWorkspaces,
    canManageWorkspaces,
    restrictToPublicWorkspace,
    allowWorkspacePermalinkParam: input.workspacesEnabled,
    canUseShareLink: input.shareLinkEnabled,
    shouldWaitForPublicMetaBeforeReveal:
      input.hasPublicEnvConfig && !input.workspacesEnabled,
  }
}
