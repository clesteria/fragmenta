import {
  createEffect,
  createSignal,
  For,
  onCleanup,
  Show,
  untrack,
} from 'solid-js'
import { AlertCircle, AlertTriangle, Check, X } from '@lucide/solid'
import {
  getToastPresentation,
  type ToastItem,
  type ToastVariant,
} from '../../hooks/notificationUtils'

interface StatusToastProps {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}

interface RenderedToast {
  toast: ToastItem
  exiting: boolean
}

const TOAST_EXIT_DURATION_MS = 180

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; iconColor: string }
> = {
  success: {
    container: 'bg-th-dock-bg text-th-dock-text border border-transparent',
    iconColor: 'text-th-success',
  },
  warning: {
    container:
      'border border-th-warning-border bg-th-warning-soft text-th-warning-text',
    iconColor: 'text-th-warning',
  },
  error: {
    container:
      'border border-th-danger-border bg-th-danger-soft text-th-danger-text',
    iconColor: 'text-th-danger',
  },
}

function ToastIcon(props: { variant: ToastVariant }) {
  const iconClass = () =>
    `h-4 w-4 shrink-0 ${VARIANT_STYLES[props.variant].iconColor}`
  return (
    <Show
      when={props.variant === 'warning'}
      fallback={
        <Show
          when={props.variant === 'error'}
          fallback={<Check class={iconClass()} aria-hidden="true" />}
        >
          <AlertCircle class={iconClass()} aria-hidden="true" />
        </Show>
      }
    >
      <AlertTriangle class={iconClass()} aria-hidden="true" />
    </Show>
  )
}

/**
 * 画面上部中央に操作フィードバック・警告・エラーのトーストを最大 3 件まで表示する。
 */
export function StatusToast(props: StatusToastProps) {
  const [renderedToasts, setRenderedToasts] = createSignal<RenderedToast[]>(
    untrack(() => props.toasts.map((toast) => ({ toast, exiting: false }))),
  )
  const exitTimers = new Map<string, number>()

  onCleanup(() => {
    for (const timerId of exitTimers.values()) {
      window.clearTimeout(timerId)
    }
    exitTimers.clear()
  })

  createEffect(
    () => props.toasts,
    (activeToasts) => {
      const activeIds = new Set(activeToasts.map((t) => t.id))

      setRenderedToasts((prev) => {
        const next: RenderedToast[] = []
        const seenIds = new Set<string>()

        for (const item of prev) {
          const active = activeToasts.find((t) => t.id === item.toast.id)
          if (active) {
            seenIds.add(active.id)
            const pendingTimer = exitTimers.get(active.id)
            if (pendingTimer !== undefined) {
              window.clearTimeout(pendingTimer)
              exitTimers.delete(active.id)
            }
            next.push({ toast: active, exiting: false })
          } else {
            next.push({ toast: item.toast, exiting: true })
            if (!exitTimers.has(item.toast.id)) {
              const timerId = window.setTimeout(() => {
                exitTimers.delete(item.toast.id)
                setRenderedToasts((current) =>
                  current.filter((entry) => entry.toast.id !== item.toast.id),
                )
              }, TOAST_EXIT_DURATION_MS)
              exitTimers.set(item.toast.id, timerId)
            }
          }
        }

        for (const toast of activeToasts) {
          if (!seenIds.has(toast.id) && activeIds.has(toast.id)) {
            next.push({ toast, exiting: false })
          }
        }

        return next
      })
    },
  )

  return (
    <Show when={renderedToasts().length > 0}>
      <div
        aria-live="polite"
        class="pointer-events-none fixed top-4 left-1/2 z-[70] flex w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 flex-col items-center gap-2 md:max-w-xl"
      >
        <For each={renderedToasts()}>
          {(entry) => {
            const presentation = () => getToastPresentation(entry.toast)
            return (
              <div
                role={presentation().role}
                class={[
                  'flex max-w-full items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium shadow-lg backdrop-blur md:text-sm',
                  presentation().pointerEventsAuto ? 'pointer-events-auto' : '',
                  VARIANT_STYLES[entry.toast.variant].container,
                  entry.exiting
                    ? 'animate-toast-exit pointer-events-none!'
                    : 'animate-toast-enter',
                ]}
              >
                <ToastIcon variant={entry.toast.variant} />
                <span class="min-w-0 break-words">{entry.toast.message}</span>
                <Show when={presentation().dismissible}>
                  <button
                    type="button"
                    onClick={() => props.onDismiss(entry.toast.id)}
                    aria-label="Close notification"
                    class="ml-1 shrink-0 rounded p-0.5 transition-colors hover:bg-th-hover-tint"
                  >
                    <X class="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </Show>
              </div>
            )
          }}
        </For>
      </div>
    </Show>
  )
}
