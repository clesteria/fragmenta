import { For, onCleanup, onMount, Show } from 'solid-js'
import { Keyboard } from 'lucide-solid'
import { DialogShell } from '../ui/DialogShell'
import { ModalHeader } from '../ui/ModalHeader'
import { ModalOverlay } from '../ui/ModalOverlay'

interface ShortcutHelpModalProps {
  shareLinkEnabled?: boolean
  onClose: () => void
}

interface ShortcutItem {
  keys: string
  description: string
  note?: string
}

interface ShortcutGroup {
  title: string
  items: ShortcutItem[]
}

const SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: 'Card actions',
    items: [
      { keys: '↑ / ↓ / ← / →', description: 'Move card cursor' },
      {
        keys: 'Home / End',
        description: 'Jump to start / end of card list',
        note: '(With cursor)',
      },
      {
        keys: 'Enter',
        description: 'Open focus view',
        note: '(With cursor / 1 selected)',
      },
      {
        keys: 'Space',
        description: 'Select / deselect card at cursor',
        note: '(With cursor)',
      },
      {
        keys: 'c',
        description: 'Create chained card',
        note: '(With cursor / focus)',
      },
      {
        keys: 'y, y',
        description: 'Copy card body',
        note: '(With cursor / focus)',
      },
      {
        keys: 'p',
        description: 'Pin / unpin card',
        note: '(With cursor / selected)',
      },
      {
        keys: 'Delete / Backspace',
        description: 'Delete card',
        note: '(With cursor / selected)',
      },
      {
        keys: 'g',
        description: 'Add tag',
        note: '(With selected)',
      },
      {
        keys: 'Shift + G',
        description: 'Remove tag',
        note: '(With selected)',
      },
      {
        keys: 'h',
        description: 'Change color',
        note: '(With selected)',
      },
      { keys: 'n', description: 'Create new card' },
      {
        keys: 'e',
        description: 'Edit card',
        note: '(With cursor / 1 selected)',
      },
      {
        keys: 's',
        description: 'Copy share link',
        note: '(Public / cursor or focus)',
      },
      { keys: 'Cmd / Ctrl + A', description: 'Select all visible cards' },
      {
        keys: 'Cmd / Ctrl + Z',
        description: 'Undo last delete',
        note: '(When toast shown)',
      },
    ],
  },
  {
    title: 'Display & layout',
    items: [
      { keys: 'Shift + C', description: 'Toggle bundling chained cards' },
      {
        keys: 'l',
        description: 'Switch layout',
        note: '(Grid / List)',
      },
      {
        keys: 't',
        description: 'Switch color theme',
        note: '(Light / Dark)',
      },
      { keys: 'b', description: 'Toggle sidebar' },
      {
        keys: 'Shift + W',
        description: 'Toggle workspace menu',
        note: '(When sidebar open)',
      },
      { keys: 'Shift + M', description: 'Toggle display & actions menu' },
      { keys: 'Shift + S', description: 'Toggle sort menu' },
      {
        keys: 'Shift + B',
        description: 'Toggle notifications',
        note: '(When present)',
      },
    ],
  },
  {
    title: 'Search & filter',
    items: [
      { keys: '/', description: 'Open / focus keyword search' },
      { keys: 'Escape', description: 'Clear', note: '(Search)' },
    ],
  },
  {
    title: 'Sync, submit & help',
    items: [
      { keys: 'Cmd / Ctrl + S', description: 'Save unsynced changes' },
      {
        keys: 'Cmd / Ctrl + Shift + D',
        description: 'Discard unsynced changes',
      },
      {
        keys: 'Cmd / Ctrl + Enter',
        description: 'Submit',
        note: '(Create / Save)',
      },
      {
        keys: 'Escape',
        description: 'Cancel / clear filters',
        note: '(Modal / Menu / Selection / Search)',
      },
      { keys: '?', description: 'Show this shortcut list' },
    ],
  },
  {
    title: 'Sidebar & navigation',
    items: [
      {
        keys: 'Tab',
        description: 'Move focus between main and sidebar',
        note: '(Temporarily opens closed sidebar)',
      },
      {
        keys: '↑ / ↓',
        description: 'Move sidebar cursor',
        note: '(Skips disabled filters)',
      },
      {
        keys: 'Enter / i',
        description: 'Include active item',
        note: '(Sidebar focus)',
      },
      {
        keys: 'e',
        description: 'Exclude active item',
        note: '(Sidebar focus)',
      },
      {
        keys: 'p',
        description: 'Pin / unpin tag',
        note: '(Sidebar tag focus)',
      },
      {
        keys: 'Delete / Backspace',
        description: 'Delete deck or tag',
        note: '(Sidebar focus)',
      },
      {
        keys: 'r',
        description: 'Rename tag',
        note: '(Sidebar tag focus)',
      },
      {
        keys: 's',
        description: 'Edit deck',
        note: '(Sidebar deck focus)',
      },
      {
        keys: 'a',
        description: 'Add deck',
        note: '(Sidebar focus)',
      },
    ],
  },
  {
    title: 'Focus view',
    items: [
      {
        keys: 'r',
        description: 'Open related cards',
        note: '(Focus view)',
      },
      {
        keys: '↑ / ↓ / ← / →',
        description: 'Move related cards cursor',
        note: '(Related cards)',
      },
      {
        keys: 'Enter',
        description: 'Open selected related card',
        note: '(Related cards)',
      },
      {
        keys: 'Escape',
        description: 'Close related cards / focus view',
      },
    ],
  },
]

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
                        props.shareLinkEnabled !== false || item.keys !== 's',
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
