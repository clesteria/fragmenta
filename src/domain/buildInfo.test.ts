import { describe, expect, it } from 'vitest'
import { buildCommitUrl, normalizeRepositoryUrl } from './buildInfo'

describe('buildInfo', () => {
  it('SSH / HTTPS / トークン付き URL から認証情報を除去した HTTPS URL を生成する', () => {
    expect(
      normalizeRepositoryUrl('git@github.com:clesteria/fragmenta.git'),
    ).toBe('https://github.com/clesteria/fragmenta')

    expect(
      normalizeRepositoryUrl(
        'https://gitlab-ci-token:secret123@github.com/clesteria/fragmenta.git',
      ),
    ).toBe('https://github.com/clesteria/fragmenta')

    expect(
      normalizeRepositoryUrl('ssh://git@github.com/clesteria/fragmenta.git'),
    ).toBe('https://github.com/clesteria/fragmenta')
  })

  it('不正な URL や空文字では空文字を返す', () => {
    expect(normalizeRepositoryUrl('')).toBe('')
    expect(normalizeRepositoryUrl('javascript:alert(1)')).toBe('')
  })

  it('有効なリポジトリ URL とハッシュからコミット URL を生成する', () => {
    const hash = '0123456789abcdef0123456789abcdef01234567'
    expect(buildCommitUrl('https://github.com/clesteria/fragmenta', hash)).toBe(
      `https://github.com/clesteria/fragmenta/commit/${hash}`,
    )

    expect(
      buildCommitUrl('https://gitlab.com/example-user/fragmenta', hash),
    ).toBe(`https://gitlab.com/example-user/fragmenta/-/commit/${hash}`)

    expect(
      buildCommitUrl('https://github.com/clesteria/fragmenta', 'unknown'),
    ).toBeNull()
    expect(buildCommitUrl('', hash)).toBeNull()
  })
})
