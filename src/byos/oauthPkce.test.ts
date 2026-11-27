import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getDefaultByosConfig } from './config'
import { startPkceLogin } from './oauthPkce'

describe('oauthPkce URL scheme validation', () => {
  const assignMock = vi.fn()

  beforeEach(() => {
    assignMock.mockReset()
    const sessionStore = new Map<string, string>()
    vi.stubGlobal('sessionStorage', {
      getItem: (key: string) => sessionStore.get(key) ?? null,
      setItem: (key: string, value: string) => {
        sessionStore.set(key, value)
      },
      removeItem: (key: string) => {
        sessionStore.delete(key)
      },
      clear: () => {
        sessionStore.clear()
      },
    })
    vi.stubGlobal('window', {
      location: {
        origin: 'https://app.example.com',
        pathname: '/',
        assign: assignMock,
      },
    })
  })

  it('javascript: や平文 http:// (非 localhost) ではリダイレクト前に拒否する', async () => {
    const base = {
      ...getDefaultByosConfig(),
      clientId: 'client-123',
    }

    await expect(
      startPkceLogin({ ...base, gitlabUrl: 'javascript:alert(1)' }),
    ).rejects.toThrow()
    await expect(
      startPkceLogin({ ...base, gitlabUrl: 'http://gitlab.example.com' }),
    ).rejects.toThrow()
    await expect(
      startPkceLogin({ ...base, gitlabUrl: 'http://192.168.1.50' }),
    ).rejects.toThrow()
    expect(assignMock).not.toHaveBeenCalled()
  })

  it('https: および localhost の http: では認可 URL へ遷移する', async () => {
    const base = {
      ...getDefaultByosConfig(),
      clientId: 'client-123',
    }

    await startPkceLogin({ ...base, gitlabUrl: 'https://gitlab.example.com/' })
    expect(assignMock).toHaveBeenCalledTimes(1)
    expect(assignMock.mock.calls[0]?.[0]).toMatch(
      /^https:\/\/gitlab\.example\.com\/oauth\/authorize\?/,
    )

    await startPkceLogin({ ...base, gitlabUrl: 'http://localhost:8080' })
    expect(assignMock).toHaveBeenCalledTimes(2)
    expect(assignMock.mock.calls[1]?.[0]).toMatch(
      /^http:\/\/localhost:8080\/oauth\/authorize\?/,
    )
  })
})
