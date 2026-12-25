import { For, onCleanup, onMount, Show } from 'solid-js'
import { Keyboard } from 'lucide-solid'
import {
  formatShortcutKeys,
  SHORTCUT_COMMAND_META,
  SHORTCUT_HELP_GROUPS,
  type ShortcutCommandId,
} from '../../hooks/shortcutDefinitions'
import { DialogShell } from '../ui/DialogShell'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'

interface ShortcutHelpModalProps {
  shareLinkEnabled?: boolean
  onClose: () => void
}

interface ShortcutItem {
  commandId: ShortcutCommandId
  keys: string
  description: string
  note?: string
}

interface ShortcutGroup {
  title: string
  items: ShortcutItem[]
}

const SHORTCUT_GROUPS: ShortcutGroup[] = SHORTCUT_HELP_GROUPS.map((group) => ({
  title: group.title,
  items: group.entries.map((entry) => {
    const meta = SHORTCUT_COMMAND_META[entry.commandId]
    return {
      commandId: entry.commandId,
      keys: entry.keysOverride ?? formatShortcutKeys(entry.commandId),
      description: meta.description,
      note: meta.note,
    }
  }),
}))

const MODIFIER_ONLY_KEYS = new Set(['Shift', 'Control', 'Meta', 'Alt'])

/**
 * キーボードショートカット一覧を表示する軽量ヘルプモーダル。
 */
export function ShortcutHelpModal(props: ShortcutHelpModalProps) {
  onMount(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (MODIFIER_ONLY_KEYS.has(e.key)) return

      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      props.onClose()
    }

    window.addEventListener('keydown', handleKeyDown, true)
    onCleanup(() => {
      window.removeEventListener('keydown', handleKeyDown, true)
    })
  })

  return (
    <ModalOverlay
      ariaLabel="Keyboard shortcuts"
      onClose={() => props.onClose()}
    >
      <DialogShell
        ariaLabel="Keyboard shortcuts"
        size="wide"
        surface="bg"
        scrollable
      >
        <ModalHeader
          title="Keyboard shortcuts"
          icon={<Keyboard class="h-4 w-4 text-th-accent" aria-hidden="true" />}
          onClose={() => props.onClose()}
        />

        <div class="flex-1 space-y-6 overflow-y-auto px-5 py-4">
          <For each={SHORTCUT_GROUPS}>
            {(group) => (
              <section>
                <h3 class="mb-2 text-center text-xs font-semibold tracking-wide text-th-text">
                  {group.title}
                </h3>
                <div class="grid grid-cols-1 gap-x-8 md:grid-cols-2">
                  <For
                    each={group.items.filter(
                      (item) =>
                        props.shareLinkEnabled !== false ||
                        item.commandId !== 'note.share',
                    )}
                  >
                    {(item) => (
                      <div class="grid grid-cols-[auto_1fr] items-center gap-3 border-b border-th-border/70 py-2 text-xs">
                        <div class="min-w-28">
                          <kbd class="inline-block rounded-md border border-th-border bg-th-surface px-2 py-0.5 font-mono text-2xs font-medium text-th-text-muted">
                            {item.keys}
                          </kbd>
                        </div>
                        <div class="text-right leading-snug text-th-text">
                          <span>{item.description}</span>
                          <Show when={item.note}>
                            <span class="block text-2xs text-th-text-subtle">
                              {item.note}
                            </span>
                          </Show>
                        </div>
                      </div>
                    )}
                  </For>
                </div>
              </section>
            )}
          </For>
        </div>

        <div class="shrink-0 border-t border-th-border bg-th-surface/50 px-5 py-2.5 text-center text-2xs text-th-text-subtle">
          Press any key to close
        </div>
      </DialogShell>
    </ModalOverlay>
  )
}
