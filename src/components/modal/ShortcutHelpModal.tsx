import { useEffect } from 'react'
import { Keyboard } from 'lucide-react'
import { ModalOverlay } from '../ui/ModalOverlay'

interface ShortcutHelpModalProps {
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
    title: '付箋の操作',
    items: [
      { keys: '↑ / ↓ / ← / →', description: '付箋カーソルを移動' },
      {
        keys: 'Home / End',
        description: '現在セクションの先頭 / 末尾へ移動',
        note: '（カーソル表示中）',
      },
      {
        keys: 'Enter',
        description: '対象の付箋をフォーカス表示',
        note: '（カーソル表示中 / 1件選択時）',
      },
      {
        keys: 'z',
        description: 'カーソル中の付箋を選択 / 解除',
        note: '（カーソル表示中）',
      },
      {
        keys: '1 〜 5',
        description: '選択中アクション（FAB）を実行',
        note: '（選択中）',
      },
      { keys: 'n', description: '新規付箋を作成' },
      {
        keys: 'e',
        description: '対象の付箋を編集',
        note: '（カーソル表示中 / 1件選択時）',
      },
      { keys: 'Cmd / Ctrl + A', description: '表示中の付箋をすべて選択' },
      {
        keys: 'u',
        description: '直前の削除を元に戻す',
        note: '（トースト表示中）',
      },
    ],
  },
  {
    title: '表示・レイアウト',
    items: [
      { keys: 'c', description: '連結付箋の束ね表示を切り替え' },
      {
        keys: 'l',
        description: '表示レイアウトを切り替え',
        note: '（タイル / リスト）',
      },
      {
        keys: 't',
        description: 'カラーテーマを切り替え',
        note: '（ライト / ダーク）',
      },
      { keys: 'b', description: 'サイドバーを開閉' },
    ],
  },
  {
    title: '検索・絞り込み',
    items: [
      { keys: '/', description: 'キーワード検索を開く・フォーカス' },
      { keys: 'x', description: '絞り込みをすべて解除' },
      { keys: 'Escape', description: 'クリア', note: '（検索）' },
    ],
  },
  {
    title: '同期・確定・ヘルプ',
    items: [
      { keys: 'p', description: '未同期の変更を保存' },
      { keys: 'Cmd / Ctrl + Enter', description: '確定', note: '（作成・保存）' },
      {
        keys: 'Escape',
        description: 'キャンセル',
        note: '（モーダル・メニュー・選択解除）',
      },
      { keys: '?', description: 'このショートカット一覧を表示' },
    ],
  },
]

const MODIFIER_ONLY_KEYS = new Set(['Shift', 'Control', 'Meta', 'Alt'])

/**
 * キーボードショートカット一覧を表示する軽量ヘルプモーダル。
 * 閉じるボタンは設けず、任意のキー入力またはマウスクリックで閉じる。
 */
export function ShortcutHelpModal({ onClose }: ShortcutHelpModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (MODIFIER_ONLY_KEYS.has(e.key)) return

      e.preventDefault()
      e.stopPropagation()
      e.stopImmediatePropagation()
      onClose()
    }

    window.addEventListener('keydown', handleKeyDown, true)
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true)
    }
  }, [onClose])

  return (
    <ModalOverlay
      ariaLabel="キーボードショートカット一覧"
      onClose={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="キーボードショートカット一覧"
        onClick={(e) => {
          e.stopPropagation()
          onClose()
        }}
        className="w-full max-w-md cursor-pointer overflow-hidden rounded-2xl border border-[var(--th-border)] bg-[var(--th-bg)] shadow-2xl md:max-w-3xl"
      >
        <div className="flex items-center gap-2 border-b border-[var(--th-border)] px-5 py-3.5">
          <Keyboard
            className="h-4 w-4 text-[var(--th-accent)]"
            aria-hidden="true"
          />
          <h2 className="text-sm font-bold text-[var(--th-text)]">
            キーボードショートカット
          </h2>
        </div>

        <div className="grid max-h-[75vh] grid-cols-1 gap-x-8 gap-y-5 overflow-y-auto px-5 py-4 md:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title}>
              <h3 className="mb-1.5 text-[11px] font-semibold tracking-wide text-[var(--th-text-subtle)]">
                {group.title}
              </h3>
              <div className="divide-y divide-[var(--th-border)]/70">
                {group.items.map((item, index) => (
                  <div
                    key={`${item.keys}-${index}`}
                    className="grid grid-cols-[auto_1fr] items-center gap-3 py-2 text-xs"
                  >
                    <div className="min-w-28">
                      <kbd className="inline-block rounded-md border border-[var(--th-border)] bg-[var(--th-surface)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--th-text-muted)]">
                        {item.keys}
                      </kbd>
                    </div>
                    <div className="text-right leading-snug text-[var(--th-text)]">
                      <span>{item.description}</span>
                      {item.note && (
                        <span className="block text-[11px] text-[var(--th-text-subtle)]">
                          {item.note}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="border-t border-[var(--th-border)] bg-[var(--th-surface)]/50 px-5 py-2.5 text-center text-[11px] text-[var(--th-text-subtle)]">
          任意のキー入力またはクリックで閉じます
        </div>
      </div>
    </ModalOverlay>
  )
}
