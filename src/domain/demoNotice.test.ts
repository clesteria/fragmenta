import { describe, expect, it } from 'vitest'
import {
  buildDemoNoticeNotification,
  DEMO_NOTICE_MESSAGE,
  DEMO_NOTICE_NOTIFICATION_KEY,
  DEMO_NOTICE_TITLE,
} from './demoNotice'

describe('demoNotice', () => {
  it('デモ環境通知ペイロードが英語タイトル・日英併記本文・warning・alsoToast で生成される', () => {
    const payload = buildDemoNoticeNotification()
    expect(payload).toEqual({
      key: DEMO_NOTICE_NOTIFICATION_KEY,
      title: DEMO_NOTICE_TITLE,
      message: DEMO_NOTICE_MESSAGE,
      variant: 'warning',
      alsoToast: true,
      dismissible: true,
    })

    const lines = payload.message.split('\n')
    expect(lines).toHaveLength(2)
    expect(lines[0]).toContain('Export')
    expect(lines[1]).toContain('Export')
  })
})
