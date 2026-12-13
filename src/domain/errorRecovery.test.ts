import { describe, expect, it } from 'vitest'
import { formatBoundaryError, isChunkLoadError } from './errorRecovery'

describe('errorRecovery', () => {
  it('isChunkLoadError は動的インポートやチャンク読込失敗を検知する', () => {
    const viteChunkErr = new TypeError(
      'Failed to fetch dynamically imported module: https://example.com/assets/SettingsModal-abc.js',
    )
    const safariChunkErr = new Error('Importing a module script failed.')
    const webpackLikeErr = new Error('Loading chunk 12 failed.')
    webpackLikeErr.name = 'ChunkLoadError'

    expect(isChunkLoadError(viteChunkErr)).toBe(true)
    expect(isChunkLoadError(safariChunkErr)).toBe(true)
    expect(isChunkLoadError(webpackLikeErr)).toBe(true)

    expect(
      isChunkLoadError(new Error('Cannot read properties of undefined')),
    ).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })

  it('formatBoundaryError はチャンクエラーと通常エラーで適切なメッセージを返す', () => {
    const chunkSummary = formatBoundaryError(
      new TypeError(
        'Failed to fetch dynamically imported module: /assets/x.js',
      ),
    )
    expect(chunkSummary.isChunkError).toBe(true)
    expect(chunkSummary.title).toBe('Failed to load view')
    expect(chunkSummary.detail).toContain(
      'TypeError: Failed to fetch dynamically imported module',
    )

    const runtimeSummary = formatBoundaryError(new Error('Unexpected state'))
    expect(runtimeSummary.isChunkError).toBe(false)
    expect(runtimeSummary.title).toBe('An unexpected error occurred')
    expect(runtimeSummary.detail).toBe('Error: Unexpected state')

    const unknownSummary = formatBoundaryError(undefined)
    expect(unknownSummary.detail).toBe('Unknown runtime error')

    const jaSummary = formatBoundaryError(undefined, 'ja')
    expect(jaSummary.title).toBe('予期しないエラーが発生しました')
    expect(jaSummary.detail).toBe('不明な実行時エラー')
  })
})
