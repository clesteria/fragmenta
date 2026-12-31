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
    modalStack?: ModalStack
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

    const onOpenAbout = vi.fn()
    const onOpenWorkspaceModal = vi.fn()
    const onExportWorkspace =
      overrides?.onExportWorkspace ?? vi.fn().mockResolvedValue(undefined)
    const onExportAllWorkspaces =
      overrides?.onExportAllWorkspaces ?? vi.fn().mockResolvedValue(undefined)
    const showToast = vi.fn()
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
        onOpenAbout,
        onOpenWorkspaceModal,
        onExportWorkspace,
        onExportAllWorkspaces,
        showToast,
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
      onOpenAbout,
      onOpenWorkspaceModal,
      onExportWorkspace,
      onExportAllWorkspaces,
      showToast,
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
      bus.emit('export')
      bus.emit('export-all-workspaces')
      bus.emit('unknown-action')
      bus.emit(123)

      expect(ctx.onOpenAbout).toHaveBeenCalledTimes(1)
      expect(ctx.onOpenWorkspaceModal).toHaveBeenCalledTimes(1)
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

      ctx.setIsStartupLoading(false)
      ctx.setIsStartupTimedOut(true)
      flush()
      bus.emit('manage-workspaces')

      ctx.setIsStartupTimedOut(false)
      ctx.setIsOverlayOpen(true)
      flush()
      bus.emit('export')

      ctx.setIsOverlayOpen(false)
      const dialogId = Symbol('confirm-dialog')
      ctx.modalStack.push(dialogId, () => undefined)
      flush()
      bus.emit('export-all-workspaces')
      bus.emit('about')

      expect(ctx.onOpenAbout).not.toHaveBeenCalled()
      expect(ctx.onOpenWorkspaceModal).not.toHaveBeenCalled()
      expect(ctx.onExportWorkspace).not.toHaveBeenCalled()
      expect(ctx.onExportAllWorkspaces).not.toHaveBeenCalled()

      ctx.modalStack.remove(dialogId)
      bus.emit('about')
      expect(ctx.onOpenAbout).toHaveBeenCalledTimes(1)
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

  it('エクスポート失敗時は unhandled rejection を防ぎ showToast(error) で通知する', async () => {
    const ctx = setup({
      locale: 'ja',
      onExportWorkspace: vi.fn().mockRejectedValue(new Error('disk full')),
      onExportAllWorkspaces: vi
        .fn()
        .mockRejectedValue(new Error('permission denied')),
    })
    try {
      await flushAsync()
      bus.emit('export')
      bus.emit('export-all-workspaces')
      await flushAsync()

      expect(ctx.showToast).toHaveBeenCalledTimes(2)
      expect(ctx.showToast).toHaveBeenNthCalledWith(1, 'disk full', 'error')
      expect(ctx.showToast).toHaveBeenNthCalledWith(
        2,
        'permission denied',
        'error',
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
})
