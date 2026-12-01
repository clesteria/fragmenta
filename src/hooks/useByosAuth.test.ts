import { describe, expect, it, vi } from 'vitest'
import {
  createSharedTokenResolver,
  type TokenResolutionResult,
} from './useByosAuth'

describe('createSharedTokenResolver', () => {
  it('同時に複数回 resolve を呼んでも resolveValidToken を 1 回だけ実行し結果を共有する', async () => {
    let release!: (value: TokenResolutionResult) => void
    const resolveValidToken = vi.fn(
      () =>
        new Promise<TokenResolutionResult>((resolve) => {
          release = resolve
        }),
    )
    const onResolved = vi.fn()
    const resolver = createSharedTokenResolver({
      resolveValidToken,
      onResolved,
    })

    const p1 = resolver.resolve()
    const p2 = resolver.resolve()
    const p3 = resolver.resolve()

    expect(resolveValidToken).toHaveBeenCalledTimes(1)

    const result: TokenResolutionResult = {
      token: 'fresh-token',
      updatedSession: {
        access_token: 'fresh-token',
        refresh_token: 'refresh-2',
        token_type: 'Bearer',
        expires_at: Date.now() + 7200_000,
      },
      cleared: false,
    }
    release(result)

    expect(await Promise.all([p1, p2, p3])).toEqual([
      'fresh-token',
      'fresh-token',
      'fresh-token',
    ])
    expect(onResolved).toHaveBeenCalledTimes(1)
    expect(onResolved).toHaveBeenCalledWith(result)
  })

  it('解決完了後に再度 resolve を呼ぶと新しく resolveValidToken を実行する', async () => {
    const resolveValidToken = vi
      .fn<() => Promise<TokenResolutionResult>>()
      .mockResolvedValueOnce({
        token: 'token-1',
        updatedSession: null,
        cleared: false,
      })
      .mockResolvedValueOnce({
        token: 'token-2',
        updatedSession: null,
        cleared: false,
      })
    const onResolved = vi.fn()
    const resolver = createSharedTokenResolver({
      resolveValidToken,
      onResolved,
    })

    expect(await resolver.resolve()).toBe('token-1')
    expect(await resolver.resolve()).toBe('token-2')
    expect(resolveValidToken).toHaveBeenCalledTimes(2)
  })

  it('invalidate 後に古い進行中リクエストが完了しても onResolved を呼ばない', async () => {
    let release!: (value: TokenResolutionResult) => void
    const resolveValidToken = vi.fn(
      () =>
        new Promise<TokenResolutionResult>((resolve) => {
          release = resolve
        }),
    )
    const onResolved = vi.fn()
    const resolver = createSharedTokenResolver({
      resolveValidToken,
      onResolved,
    })

    const p1 = resolver.resolve()
    resolver.invalidate()

    release({
      token: 'stale-token',
      updatedSession: {
        access_token: 'stale-token',
        token_type: 'Bearer',
        expires_at: Date.now() + 7200_000,
      },
      cleared: false,
    })

    expect(await p1).toBe('stale-token')
    expect(onResolved).not.toHaveBeenCalled()
  })

  it('resolveValidToken が失敗しても次回 resolve で再試行できる', async () => {
    const resolveValidToken = vi
      .fn<() => Promise<TokenResolutionResult>>()
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce({
        token: 'recovered-token',
        updatedSession: null,
        cleared: false,
      })
    const onResolved = vi.fn()
    const resolver = createSharedTokenResolver({
      resolveValidToken,
      onResolved,
    })

    await expect(resolver.resolve()).rejects.toThrow('network error')
    expect(await resolver.resolve()).toBe('recovered-token')
    expect(onResolved).toHaveBeenCalledTimes(1)
  })
})
