import { createRoot, createSignal, flush } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Locale } from '../domain'
import type { TauriInternals } from '../storage/runtime'
import { ModalStack } from './modalStack'
import {
  TAURI_MENU_ACTION_EVENT,
  useTauriMenuActions,
} from './useTauriMenuActions'

interface MockEventBus {
  emit: (payload: unknown) => void
  invoke: ReturnType<typeof vi.fn>
  unregisterCallback: ReturnType<typeof vi.fn>
}

function installMockEventBus(): MockEventBus {
  let listener: ((message: { payload: unknown }) => void) | undefined
  const invoke = vi.fn(async (cmd: string) => {
    if (cmd === 'plugin:event|listen') return 1
    return undefined
  })
  const unregisterCallback = vi.fn()

  vi.stubGlobal('window', {
    __TAURI_INTERNALS__: {
      invoke: invoke as TauriInternals['invoke'],
      transformCallback: ((cb: ((response: unknown) => void) | undefined) => {
        listener = cb as (message: { payload: unknown }) => void
        return 1
      }) as TauriInternals['transformCallback'],
      unregisterCallback,
    } satisfies TauriInternals,
  })

  return {
    emit: (payload: unknown) => {
      listener?.({ payload })
    },
    invoke,
    unregisterCallback,
  }
}

async function flushAsync(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

describe('useTauriMenuActions', () => {
  let bus: MockEventBus

  beforeEach(() => {
    bus = installMockEventBus()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function setup(overrides?: {
    locale?: Locale
    isStartupLoading?: boolean
    isStartupTimedOut?: boolean
    isOverlayOpen?: boolean
    canManageWorkspaces?: boolean
    isReadOnly?: boolean
    notesCount?: number
    isExporting?: boolean
    isImporting?: boolean
    modalStack?: ModalStack
    onImportFile?: (file: File) => Promise<void>
    onReportImportError?: (err: unknown) => void
    pickImportFile?: () => Promise<File | null>
    onExportWorkspace?: () => Promise<void>
    onExportAllWorkspaces?: () => Promise<void>
  }) {
    const [isStartupLoading, setIsStartupLoading] = createSignal(
      overrides?.isStartupLoading ?? false,
    )
    const [isStartupTimedOut, setIsStartupTimedOut] = createSignal(
      overrides?.isStartupTimedOut ?? false,
    )
    const [isOverlayOpen, setIsOverlayOpen] = createSignal(
      overrides?.isOverlayOpen ?? false,
    )
    const [canManageWorkspaces, setCanManageWorkspaces] = createSignal(
      overrides?.canManageWorkspaces ?? true,
    )
    const [isReadOnly, setIsReadOnly] = createSignal(
      overrides?.isReadOnly ?? false,
    )
    const [notesCount, setNotesCount] = createSignal(overrides?.notesCount ?? 3)
    const [isExporting, setIsExporting] = createSignal(
      overrides?.isExporting ?? false,
    )
    const [isImporting, setIsImporting] = createSignal(
      overrides?.isImporting ?? false,
    )

    const onOpenAbout = vi.fn()
    const onOpenWorkspaceModal = vi.fn()
    const onOpenFontSettings = vi.fn()
    const onImportFile =
      overrides?.onImportFile ?? vi.fn().mockResolvedValue(undefined)
    const onReportImportError = overrides?.onReportImportError ?? vi.fn()
    const pickImportFile =
      overrides?.pickImportFile ?? vi.fn().mockResolvedValue(null)
    const onExportWorkspace =
      overrides?.onExportWorkspace ?? vi.fn().mockResolvedValue(undefined)
    const onExportAllWorkspaces =
      overrides?.onExportAllWorkspaces ?? vi.fn().mockResolvedValue(undefined)
    const pushPersistentNotification = vi.fn()
    const clearNotificationByKey = vi.fn()
    const modalStack = overrides?.modalStack ?? new ModalStack()

    let dispose!: () => void
    createRoot((d) => {
      dispose = d
      useTauriMenuActions({
        locale: () => overrides?.locale ?? 'en',
        isStartupLoading,
        isStartupTimedOut,
        isOverlayOpen,
        canManageWorkspaces,
        isReadOnly,
        notesCount,
        isExporting,
        isImporting,
        onOpenAbout,
        onOpenWorkspaceModal,
        onOpenFontSettings,
        onImportFile,
        onReportImportError,
        onExportWorkspace,
        onExportAllWorkspaces,
        pushPersistentNotification,
        clearNotificationByKey,
        pickImportFile,
        modalStack,
      })
    })
    flush()

    return {
      setIsStartupLoading,
      setIsStartupTimedOut,
      setIsOverlayOpen,
      setCanManageWorkspaces,
      setIsReadOnly,
      setNotesCount,
      setIsExporting,
      setIsImporting,
      onOpenAbout,
      onOpenWorkspaceModal,
      onOpenFontSettings,
      onImportFile,
      onReportImportError,
      pickImportFile,
      onExportWorkspace,
      onExportAllWorkspaces,
      pushPersistentNotification,
      clearNotificationByKey,
      modalStack,
      dispose,
    }
  }

  it('通常時に各アクションを対応ハンドラへ振り分ける', async () => {
    const ctx = setup()
    try {
      await flushAsync()
      bus.emit('about')
      bus.emit('manage-workspaces')
      bus.emit('font-settings')
      bus.emit('export')
      bus.emit('export-all-workspaces')
      bus.emit('unknown-action')
      bus.emit(123)

      expect(ctx.onOpenAbout).toHaveBeenCalledTimes(1)
      expect(ctx.onOpenWorkspaceModal).toHaveBeenCalledTimes(1)
      expect(ctx.onOpenFontSettings).toHaveBeenCalledTimes(1)
      expect(ctx.onExportWorkspace).toHaveBeenCalledTimes(1)
      expect(ctx.onExportAllWorkspaces).toHaveBeenCalledTimes(1)
    } finally {
      ctx.dispose()
    }
  })

  it('起動中・タイムアウト・オーバーレイ・ModalStack 表示中はすべて抑止する', async () => {
    const ctx = setup()
    try {
      await flushAsync()

      ctx.setIsStartupLoading(true)
      flush()
      bus.emit('about')
      bus.emit('font-settings')

      ctx.setIsStartupLoading(false)
      ctx.setIsStartupTimedOut(true)
      flush()
      bus.emit('manage-workspaces')
      bus.emit('font-settings')

      ctx.setIsStartupTimedOut(false)
      ctx.setIsOverlayOpen(true)
      flush()
      bus.emit('export')
      bus.emit('font-settings')

      ctx.setIsOverlayOpen(false)
      const dialogId = Symbol('confirm-dialog')
      ctx.modalStack.push(dialogId, () => undefined)
      flush()
      bus.emit('export-all-workspaces')
      bus.emit('about')
      bus.emit('font-settings')

      expect(ctx.onOpenAbout).not.toHaveBeenCalled()
      expect(ctx.onOpenWorkspaceModal).not.toHaveBeenCalled()
      expect(ctx.onOpenFontSettings).not.toHaveBeenCalled()
      expect(ctx.onExportWorkspace).not.toHaveBeenCalled()
      expect(ctx.onExportAllWorkspaces).not.toHaveBeenCalled()

      ctx.modalStack.remove(dialogId)
      bus.emit('about')
      bus.emit('font-settings')
      expect(ctx.onOpenAbout).toHaveBeenCalledTimes(1)
      expect(ctx.onOpenFontSettings).toHaveBeenCalledTimes(1)
    } finally {
      ctx.dispose()
    }
  })

  it('個別ガード条件（canManageWorkspaces / isReadOnly / notesCount / isExporting）で抑止する', async () => {
    const ctx = setup()
    try {
      await flushAsync()

      ctx.setCanManageWorkspaces(false)
      flush()
      bus.emit('manage-workspaces')
      bus.emit('export-all-workspaces')
      expect(ctx.onOpenWorkspaceModal).not.toHaveBeenCalled()
      expect(ctx.onExportAllWorkspaces).not.toHaveBeenCalled()

      ctx.setCanManageWorkspaces(true)
      ctx.setIsReadOnly(true)
      flush()
      bus.emit('export')
      expect(ctx.onExportWorkspace).not.toHaveBeenCalled()

      ctx.setIsReadOnly(false)
      ctx.setNotesCount(0)
      flush()
      bus.emit('export')
      expect(ctx.onExportWorkspace).not.toHaveBeenCalled()

      ctx.setNotesCount(2)
      ctx.setIsExporting(true)
      flush()
      bus.emit('export')
      bus.emit('export-all-workspaces')
      expect(ctx.onExportWorkspace).not.toHaveBeenCalled()
      expect(ctx.onExportAllWorkspaces).not.toHaveBeenCalled()
    } finally {
      ctx.dispose()
    }
  })

  it('エクスポート失敗時は unhandled rejection を防ぎ常駐通知(export-error)を押し、成功時は clearNotificationByKey を呼ぶ', async () => {
    const ctx = setup({
      locale: 'ja',
      onExportWorkspace: vi
        .fn()
        .mockRejectedValueOnce(new Error('disk full'))
        .mockResolvedValueOnce(undefined),
      onExportAllWorkspaces: vi
        .fn()
        .mockRejectedValueOnce(new Error('permission denied'))
        .mockResolvedValueOnce(undefined),
    })
    try {
      await flushAsync()
      bus.emit('export')
      bus.emit('export-all-workspaces')
      await flushAsync()

      expect(ctx.pushPersistentNotification).toHaveBeenCalledTimes(2)
      expect(ctx.pushPersistentNotification).toHaveBeenNthCalledWith(1, {
        key: 'export-error',
        message: 'disk full',
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })
      expect(ctx.pushPersistentNotification).toHaveBeenNthCalledWith(2, {
        key: 'export-error',
        message: 'permission denied',
        variant: 'error',
        dismissible: true,
        repeatToastOnUnchanged: true,
      })
      expect(ctx.clearNotificationByKey).not.toHaveBeenCalled()

      bus.emit('export')
      bus.emit('export-all-workspaces')
      await flushAsync()
      expect(ctx.clearNotificationByKey).toHaveBeenCalledTimes(2)
      expect(ctx.clearNotificationByKey).toHaveBeenNthCalledWith(
        1,
        'export-error',
      )
      expect(ctx.clearNotificationByKey).toHaveBeenNthCalledWith(
        2,
        'export-error',
      )
    } finally {
      ctx.dispose()
    }
  })

  it('dispose 時に必ず unlisten と unregisterCallback を呼ぶ', async () => {
    const ctx = setup()
    await flushAsync()
    expect(bus.invoke).toHaveBeenCalledWith('plugin:event|listen', {
      event: TAURI_MENU_ACTION_EVENT,
      target: { kind: 'Any' },
      handler: 1,
    })

    ctx.dispose()
    await flushAsync()
    expect(bus.invoke).toHaveBeenCalledWith('plugin:event|unlisten', {
      event: TAURI_MENU_ACTION_EVENT,
      eventId: 1,
    })
    expect(bus.unregisterCallback).toHaveBeenCalledWith(1)
  })

  it('import アクションはガード条件（起動中・タイムアウト・オーバーレイ・ModalStack・isReadOnly・isImporting）で抑止する', async () => {
    const ctx = setup()
    try {
      await flushAsync()

      ctx.setIsStartupLoading(true)
      flush()
      bus.emit('import')

      ctx.setIsStartupLoading(false)
      ctx.setIsStartupTimedOut(true)
      flush()
      bus.emit('import')

      ctx.setIsStartupTimedOut(false)
      ctx.setIsOverlayOpen(true)
      flush()
      bus.emit('import')

      ctx.setIsOverlayOpen(false)
      const dialogId = Symbol('confirm-dialog')
      ctx.modalStack.push(dialogId, () => undefined)
      flush()
      bus.emit('import')

      ctx.modalStack.remove(dialogId)
      ctx.setIsReadOnly(true)
      flush()
      bus.emit('import')

      ctx.setIsReadOnly(false)
      ctx.setIsImporting(true)
      flush()
      bus.emit('import')

      await flushAsync()
      expect(ctx.pickImportFile).not.toHaveBeenCalled()
      expect(ctx.onImportFile).not.toHaveBeenCalled()
    } finally {
      ctx.dispose()
    }
  })

  it('import アクションはダイアログ表示・読み込み中の再入を抑止し、キャンセル時は no-op にする', async () => {
    let resolvePick!: (file: File | null) => void
    const pickImportFile = vi.fn(
      () =>
        new Promise<File | null>((resolve) => {
          resolvePick = resolve
        }),
    )
    const ctx = setup({ pickImportFile })
    try {
      await flushAsync()

      bus.emit('import')
      bus.emit('import')
      expect(pickImportFile).toHaveBeenCalledTimes(1)

      resolvePick(null)
      await flushAsync()
      expect(ctx.onImportFile).not.toHaveBeenCalled()
      expect(ctx.onReportImportError).not.toHaveBeenCalled()

      // 完了後は再度起動できること
      bus.emit('import')
      expect(pickImportFile).toHaveBeenCalledTimes(2)
      resolvePick(null)
      await flushAsync()
    } finally {
      ctx.dispose()
    }
  })

  it('import アクションは .json.gz / .json 成功時に onImportFile を呼び、失敗時は onReportImportError へ連携する', async () => {
    const gzFile = new File([new Uint8Array([0x1f, 0x8b])], 'backup.json.gz')
    const jsonFile = new File(['{}'], 'workspace.json')
    const boom = new Error('import boom')
    const pickImportFile = vi
      .fn<() => Promise<File | null>>()
      .mockResolvedValueOnce(gzFile)
      .mockResolvedValueOnce(jsonFile)
      .mockRejectedValueOnce(boom)

    const ctx = setup({ pickImportFile })
    try {
      await flushAsync()

      bus.emit('import')
      await flushAsync()
      expect(ctx.onImportFile).toHaveBeenNthCalledWith(1, gzFile)

      bus.emit('import')
      await flushAsync()
      expect(ctx.onImportFile).toHaveBeenNthCalledWith(2, jsonFile)

      bus.emit('import')
      await flushAsync()
      expect(ctx.onReportImportError).toHaveBeenCalledWith(boom)
      expect(ctx.pushPersistentNotification).not.toHaveBeenCalled()
    } finally {
      ctx.dispose()
    }
  })
})
