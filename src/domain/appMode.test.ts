import { describe, expect, it } from 'vitest'
import { resolveAppMode } from './appMode'

describe('appMode domain', () => {
  it('通常ビルドのローカルモードでは編集・ワークスペース管理がすべて有効になる', () => {
    const mode = resolveAppMode({
      hasPublicEnvConfig: false,
      workspacesEnabled: true,
      shareLinkEnabled: false,
      byosMode: 'local',
      isAuthenticated: false,
      isPublicWorkspaceAuthenticated: false,
    })

    expect(mode).toEqual({
      isPublicMode: false,
      isReadOnly: false,
      canWrite: true,
      canSwitchWorkspaces: true,
      canManageWorkspaces: true,
      restrictToPublicWorkspace: false,
      allowWorkspacePermalinkParam: true,
      canUseShareLink: false,
      shouldWaitForPublicMetaBeforeReveal: false,
    })
  })

  it('通常ビルドのリモートモードでは認証状態に応じて閲覧専用と編集可能が切り替わる', () => {
    const unauth = resolveAppMode({
      hasPublicEnvConfig: false,
      workspacesEnabled: true,
      shareLinkEnabled: true,
      byosMode: 'remote',
      isAuthenticated: false,
      isPublicWorkspaceAuthenticated: false,
    })
    expect(unauth.isReadOnly).toBe(true)
    expect(unauth.canWrite).toBe(false)
    expect(unauth.canSwitchWorkspaces).toBe(true)
    expect(unauth.canManageWorkspaces).toBe(false)
    expect(unauth.canUseShareLink).toBe(true)

    const auth = resolveAppMode({
      hasPublicEnvConfig: false,
      workspacesEnabled: true,
      shareLinkEnabled: true,
      byosMode: 'remote',
      isAuthenticated: true,
      isPublicWorkspaceAuthenticated: false,
    })
    expect(auth.isReadOnly).toBe(false)
    expect(auth.canWrite).toBe(true)
    expect(auth.canSwitchWorkspaces).toBe(true)
    expect(auth.canManageWorkspaces).toBe(true)
  })

  it('公開固定モード（VITE_ENABLE_WORKSPACES=false）では未認証時に単一公開ワークスペースへ制限される', () => {
    const mode = resolveAppMode({
      hasPublicEnvConfig: true,
      workspacesEnabled: false,
      shareLinkEnabled: true,
      byosMode: 'remote',
      isAuthenticated: false,
      isPublicWorkspaceAuthenticated: false,
    })

    expect(mode).toEqual({
      isPublicMode: true,
      isReadOnly: true,
      canWrite: false,
      canSwitchWorkspaces: false,
      canManageWorkspaces: false,
      restrictToPublicWorkspace: true,
      allowWorkspacePermalinkParam: false,
      canUseShareLink: true,
      shouldWaitForPublicMetaBeforeReveal: true,
    })
  })

  it('公開固定モードでも公開ワークスペース認証後は制限が解除されワークスペース管理が可能になる', () => {
    const authRemote = resolveAppMode({
      hasPublicEnvConfig: true,
      workspacesEnabled: false,
      shareLinkEnabled: true,
      byosMode: 'remote',
      isAuthenticated: true,
      isPublicWorkspaceAuthenticated: true,
    })
    expect(authRemote.isReadOnly).toBe(false)
    expect(authRemote.canWrite).toBe(true)
    expect(authRemote.canSwitchWorkspaces).toBe(true)
    expect(authRemote.canManageWorkspaces).toBe(true)
    expect(authRemote.restrictToPublicWorkspace).toBe(false)
    expect(authRemote.allowWorkspacePermalinkParam).toBe(false)

    // 認証後に他のローカルワークスペースへ切り替えてもワークスペース管理は維持される
    const authLocal = resolveAppMode({
      hasPublicEnvConfig: true,
      workspacesEnabled: false,
      shareLinkEnabled: true,
      byosMode: 'local',
      isAuthenticated: false,
      isPublicWorkspaceAuthenticated: true,
    })
    expect(authLocal.isReadOnly).toBe(false)
    expect(authLocal.canWrite).toBe(true)
    expect(authLocal.canSwitchWorkspaces).toBe(true)
    expect(authLocal.canManageWorkspaces).toBe(true)
    expect(authLocal.restrictToPublicWorkspace).toBe(false)
  })
})
