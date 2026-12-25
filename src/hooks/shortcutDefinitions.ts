/**
 * グローバルショートカットおよび関連スコープのコマンド ID・バインディング定義・表示メタデータ。
 *
 * 将来のゲームパッド対応（入力デバイス別のボタン割り当て・ヒント差し替え）や
 * キー再割り当て（リバインド）を見越し、コマンド ID を軸に入力トリガー定義と
 * 表示メタデータを分離して管理する。
 */

export type ShortcutScope = 'global' | 'sequence' | 'editor' | 'search' | 'focus'

export type ShortcutRegion = 'any' | 'main' | 'sidebar'

export type ShortcutCommandId =
  // カード・メイン操作
  | 'nav.moveRegion'
  | 'nav.move'
  | 'nav.moveEdge'
  | 'nav.confirm'
  | 'note.toggleSelect'
  | 'note.createLinked'
  | 'note.copyBody'
  | 'note.togglePin'
  | 'note.delete'
  | 'note.addTags'
  | 'note.removeTags'
  | 'note.changeColor'
  | 'note.create'
  | 'note.edit'
  | 'note.share'
  | 'note.selectAll'
  | 'note.undo'
  // 表示・レイアウト
  | 'display.toggleBundleChains'
  | 'display.toggleLayout'
  | 'display.toggleTheme'
  | 'display.toggleSidebar'
  | 'display.toggleWorkspaceMenu'
  | 'display.toggleAppMenu'
  | 'display.toggleSortMenu'
  // 検索・フィルタ
  | 'search.focus'
  | 'search.clear'
  // 同期・送信・ヘルプ
  | 'sync.save'
  | 'sync.discard'
  | 'editor.submit'
  | 'global.cancel'
  | 'help.open'
  // サイドバー操作
  | 'sidebar.move'
  | 'sidebar.include'
  | 'sidebar.exclude'
  | 'sidebar.togglePinTag'
  | 'sidebar.delete'
  | 'sidebar.rename'
  | 'sidebar.editDeck'
  | 'sidebar.addDeck'
  // フォーカスビュー固有
  | 'focus.openRelated'
  | 'focus.moveRelated'
  | 'focus.openSelectedRelated'
  | 'focus.close'

/**
 * キーボードの単一キー（`dispatchGlobalShortcut` 対象）の宣言的バインディング定義。
 */
export interface GlobalShortcutBinding {
  commandId: ShortcutCommandId
  scope: 'global'
  /** 照合キー（英字は小文字、特殊キーは KeyboardEvent.key と同じ表記） */
  key: string
  /** Ctrl / Cmd 修飾キーの要求 */
  modKey?: boolean
  /** Shift 修飾キーの要求（'any' は有無を問わない） */
  shiftKey?: boolean | 'any'
  /** 対象フォーカス領域（省略時は 'any'） */
  region?: ShortcutRegion
  /** Read-Only モード中も実行を許可するか（省略時は true） */
  allowReadOnly?: boolean
  /** 実行条件を満たさなくてもイベント消費（ブラウザ既定動作抑止）するか */
  consumeWhenDisabled?: boolean
  /** インタラクティブ要素（button / a 等）上では発火しないか */
  disallowInteractiveTarget?: boolean
}

/**
 * `dispatchGlobalShortcut` の実行経路外にあるショートカットのメタデータ定義。
 * （連続入力 `y, y`・エディタ送信・検索バー・FocusView 固有キーなど）
 */
export interface ScopedShortcutBinding {
  commandId: ShortcutCommandId
  scope: Exclude<ShortcutScope, 'global'>
  /** 単一キーまたはシーケンス（例: ['y', 'y']） */
  keys: readonly string[]
  modKey?: boolean
  shiftKey?: boolean
}

/**
 * ヘルプ表示等で参照するコマンド単位の表示メタデータ。
 * 入力トリガー定義と分離しておくことで、将来の i18n 化やゲームパッド用ヒント差し替えに備える。
 */
export interface ShortcutCommandMeta {
  description: string
  note?: string
}

export interface ShortcutHelpGroupDef {
  title: string
  entries: readonly ShortcutHelpEntryDef[]
}

export interface ShortcutHelpEntryDef {
  commandId: ShortcutCommandId
  /** 表示に使うスコープ（省略時は commandId 定義を自動参照） */
  scope?: ShortcutScope
  /** ヘルプ上のキー表記を手動指定する場合のみ設定（例: サイドバー専用の ↑ / ↓ 等） */
  keysOverride?: string
}

/**
 * `dispatchGlobalShortcut` が走査して実行する単一キーバインディングテーブル。
 * `MOD_ALLOWED_KEYS` はこのテーブルの `modKey: true` エントリから導出される。
 */
export const GLOBAL_SHORTCUT_BINDINGS: readonly GlobalShortcutBinding[] = [
  // Mod キー併用
  {
    commandId: 'note.selectAll',
    scope: 'global',
    key: 'a',
    modKey: true,
    shiftKey: false,
    allowReadOnly: false,
  },
  {
    commandId: 'sync.save',
    scope: 'global',
    key: 's',
    modKey: true,
    shiftKey: false,
    allowReadOnly: false,
    consumeWhenDisabled: true,
  },
  {
    commandId: 'sync.discard',
    scope: 'global',
    key: 'd',
    modKey: true,
    shiftKey: true,
    allowReadOnly: false,
    consumeWhenDisabled: true,
  },
  {
    commandId: 'note.undo',
    scope: 'global',
    key: 'z',
    modKey: true,
    shiftKey: false,
    allowReadOnly: true,
  },

  // ナビゲーション・決定・選択・削除
  {
    commandId: 'nav.moveRegion',
    scope: 'global',
    key: 'Tab',
    shiftKey: false,
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'nav.move',
    scope: 'global',
    key: 'ArrowUp',
    shiftKey: 'any',
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'nav.move',
    scope: 'global',
    key: 'ArrowDown',
    shiftKey: 'any',
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'nav.move',
    scope: 'global',
    key: 'ArrowLeft',
    shiftKey: 'any',
    region: 'main',
    allowReadOnly: true,
  },
  {
    commandId: 'nav.move',
    scope: 'global',
    key: 'ArrowRight',
    shiftKey: 'any',
    region: 'main',
    allowReadOnly: true,
  },
  {
    commandId: 'nav.moveEdge',
    scope: 'global',
    key: 'Home',
    shiftKey: false,
    region: 'main',
    allowReadOnly: true,
  },
  {
    commandId: 'nav.moveEdge',
    scope: 'global',
    key: 'End',
    shiftKey: false,
    region: 'main',
    allowReadOnly: true,
  },
  {
    commandId: 'nav.confirm',
    scope: 'global',
    key: 'Enter',
    shiftKey: 'any',
    region: 'any',
    allowReadOnly: true,
    disallowInteractiveTarget: true,
  },
  {
    commandId: 'note.toggleSelect',
    scope: 'global',
    key: ' ',
    shiftKey: 'any',
    region: 'main',
    allowReadOnly: false,
    disallowInteractiveTarget: true,
  },
  {
    commandId: 'note.delete',
    scope: 'global',
    key: 'Delete',
    shiftKey: false,
    region: 'main',
    allowReadOnly: false,
  },
  {
    commandId: 'note.delete',
    scope: 'global',
    key: 'Backspace',
    shiftKey: false,
    region: 'main',
    allowReadOnly: false,
  },
  {
    commandId: 'sidebar.delete',
    scope: 'global',
    key: 'Delete',
    shiftKey: false,
    region: 'sidebar',
    allowReadOnly: false,
  },
  {
    commandId: 'sidebar.delete',
    scope: 'global',
    key: 'Backspace',
    shiftKey: false,
    region: 'sidebar',
    allowReadOnly: false,
  },

  // Shift + 文字キー
  {
    commandId: 'display.toggleBundleChains',
    scope: 'global',
    key: 'c',
    shiftKey: true,
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'note.removeTags',
    scope: 'global',
    key: 'g',
    shiftKey: true,
    region: 'main',
    allowReadOnly: false,
  },
  {
    commandId: 'display.toggleWorkspaceMenu',
    scope: 'global',
    key: 'w',
    shiftKey: true,
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'display.toggleAppMenu',
    scope: 'global',
    key: 'm',
    shiftKey: true,
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'display.toggleSortMenu',
    scope: 'global',
    key: 's',
    shiftKey: true,
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'display.toggleLayout',
    scope: 'global',
    key: 'l',
    shiftKey: true,
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'display.toggleTheme',
    scope: 'global',
    key: 't',
    shiftKey: true,
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'display.toggleSidebar',
    scope: 'global',
    key: 'b',
    shiftKey: true,
    region: 'any',
    allowReadOnly: true,
  },

  // ヘルプ・検索・新規作成（両領域共通）
  {
    commandId: 'help.open',
    scope: 'global',
    key: '?',
    shiftKey: 'any',
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'search.focus',
    scope: 'global',
    key: '/',
    shiftKey: false,
    region: 'any',
    allowReadOnly: true,
  },
  {
    commandId: 'note.create',
    scope: 'global',
    key: 'n',
    shiftKey: false,
    region: 'any',
    allowReadOnly: false,
  },

  // サイドバー領域
  {
    commandId: 'sidebar.include',
    scope: 'global',
    key: 'i',
    shiftKey: false,
    region: 'sidebar',
    allowReadOnly: true,
  },
  {
    commandId: 'sidebar.exclude',
    scope: 'global',
    key: 'e',
    shiftKey: false,
    region: 'sidebar',
    allowReadOnly: true,
  },
  {
    commandId: 'sidebar.rename',
    scope: 'global',
    key: 'r',
    shiftKey: false,
    region: 'sidebar',
    allowReadOnly: false,
  },
  {
    commandId: 'sidebar.editDeck',
    scope: 'global',
    key: 's',
    shiftKey: false,
    region: 'sidebar',
    allowReadOnly: false,
  },
  {
    commandId: 'sidebar.addDeck',
    scope: 'global',
    key: 'a',
    shiftKey: false,
    region: 'sidebar',
    allowReadOnly: false,
  },

  // メイン領域
  {
    commandId: 'note.edit',
    scope: 'global',
    key: 'e',
    shiftKey: false,
    region: 'main',
    allowReadOnly: false,
  },
  {
    commandId: 'note.share',
    scope: 'global',
    key: 's',
    shiftKey: false,
    region: 'main',
    allowReadOnly: true,
  },
  {
    commandId: 'note.createLinked',
    scope: 'global',
    key: 'c',
    shiftKey: false,
    region: 'main',
    allowReadOnly: false,
  },
  {
    commandId: 'note.togglePin',
    scope: 'global',
    key: 'p',
    shiftKey: false,
    region: 'main',
    allowReadOnly: false,
  },
  {
    commandId: 'note.addTags',
    scope: 'global',
    key: 'g',
    shiftKey: false,
    region: 'main',
    allowReadOnly: false,
  },
  {
    commandId: 'note.changeColor',
    scope: 'global',
    key: 'h',
    shiftKey: false,
    region: 'main',
    allowReadOnly: false,
  },
]

/**
 * 実行テーブル（`GLOBAL_SHORTCUT_BINDINGS`）外のショートカット定義。
 * 連続入力・エディタ送信・検索バー・FocusView 固有のキーを同じコマンド体系で管理する。
 */
export const SCOPED_SHORTCUT_BINDINGS: readonly ScopedShortcutBinding[] = [
  { commandId: 'note.copyBody', scope: 'sequence', keys: ['y', 'y'] },
  { commandId: 'editor.submit', scope: 'editor', keys: ['Enter'], modKey: true },
  { commandId: 'search.clear', scope: 'search', keys: ['Escape'] },
  { commandId: 'focus.openRelated', scope: 'focus', keys: ['r'] },
  {
    commandId: 'focus.moveRelated',
    scope: 'focus',
    keys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
  },
  { commandId: 'focus.openSelectedRelated', scope: 'focus', keys: ['Enter'] },
  { commandId: 'focus.close', scope: 'focus', keys: ['Escape'] },
]

/**
 * `GLOBAL_SHORTCUT_BINDINGS` の `modKey: true` エントリから導出される許可キー集合。
 */
export const MOD_ALLOWED_KEYS: ReadonlySet<string> = new Set(
  GLOBAL_SHORTCUT_BINDINGS.filter((binding) => binding.modKey).map((binding) =>
    binding.key.toLowerCase(),
  ),
)

/**
 * コマンド ID ごとの表示メタデータ。
 */
export const SHORTCUT_COMMAND_META: Readonly<
  Record<ShortcutCommandId, ShortcutCommandMeta>
> = {
  'nav.moveRegion': {
    description: 'Move focus between main and sidebar',
    note: '(Temporarily opens closed sidebar)',
  },
  'nav.move': { description: 'Move card cursor' },
  'nav.moveEdge': {
    description: 'Jump to start / end of card list',
    note: '(With cursor)',
  },
  'nav.confirm': {
    description: 'Open focus view',
    note: '(With cursor / 1 selected)',
  },
  'note.toggleSelect': {
    description: 'Select / deselect card at cursor',
    note: '(With cursor)',
  },
  'note.createLinked': {
    description: 'Create chained card',
    note: '(With cursor / focus)',
  },
  'note.copyBody': {
    description: 'Copy card body',
    note: '(With cursor / focus)',
  },
  'note.togglePin': {
    description: 'Pin / unpin card',
    note: '(With cursor / selected)',
  },
  'note.delete': {
    description: 'Delete card',
    note: '(With cursor / selected)',
  },
  'note.addTags': { description: 'Add tag', note: '(With selected)' },
  'note.removeTags': { description: 'Remove tag', note: '(With selected)' },
  'note.changeColor': { description: 'Change color', note: '(With selected)' },
  'note.create': { description: 'Create new card' },
  'note.edit': {
    description: 'Edit card',
    note: '(With cursor / 1 selected)',
  },
  'note.share': {
    description: 'Copy share link',
    note: '(Public / cursor or focus)',
  },
  'note.selectAll': { description: 'Select all visible cards' },
  'note.undo': {
    description: 'Undo last delete',
    note: '(When toast shown)',
  },
  'display.toggleBundleChains': {
    description: 'Toggle bundling chained cards',
  },
  'display.toggleLayout': {
    description: 'Switch layout',
    note: '(Grid / List)',
  },
  'display.toggleTheme': {
    description: 'Switch color theme',
    note: '(Light / Dark)',
  },
  'display.toggleSidebar': { description: 'Toggle sidebar' },
  'display.toggleWorkspaceMenu': {
    description: 'Toggle workspace menu',
    note: '(When sidebar open)',
  },
  'display.toggleAppMenu': { description: 'Toggle display & actions menu' },
  'display.toggleSortMenu': { description: 'Toggle sort menu' },
  'search.focus': { description: 'Open / focus keyword search' },
  'search.clear': { description: 'Clear', note: '(Search)' },
  'sync.save': { description: 'Save unsynced changes' },
  'sync.discard': { description: 'Discard unsynced changes' },
  'editor.submit': { description: 'Submit', note: '(Create / Save)' },
  'global.cancel': {
    description: 'Cancel / clear filters',
    note: '(Modal / Menu / Selection / Search)',
  },
  'help.open': { description: 'Show this shortcut list' },
  'sidebar.move': {
    description: 'Move sidebar cursor',
    note: '(Skips disabled filters)',
  },
  'sidebar.include': {
    description: 'Include active item',
    note: '(Sidebar focus)',
  },
  'sidebar.exclude': {
    description: 'Exclude active item',
    note: '(Sidebar focus)',
  },
  'sidebar.togglePinTag': {
    description: 'Pin / unpin tag',
    note: '(Sidebar tag focus)',
  },
  'sidebar.delete': {
    description: 'Delete deck or tag',
    note: '(Sidebar focus)',
  },
  'sidebar.rename': {
    description: 'Rename tag',
    note: '(Sidebar tag focus)',
  },
  'sidebar.editDeck': {
    description: 'Edit deck',
    note: '(Sidebar deck focus)',
  },
  'sidebar.addDeck': {
    description: 'Add deck',
    note: '(Sidebar focus)',
  },
  'focus.openRelated': {
    description: 'Open related cards',
    note: '(Focus view)',
  },
  'focus.moveRelated': {
    description: 'Move related cards cursor',
    note: '(Related cards)',
  },
  'focus.openSelectedRelated': {
    description: 'Open selected related card',
    note: '(Related cards)',
  },
  'focus.close': { description: 'Close related cards / focus view' },
}

const KEY_DISPLAY_LABELS: Readonly<Record<string, string>> = {
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  ' ': 'Space',
}

function formatSingleKeyLabel(key: string): string {
  return KEY_DISPLAY_LABELS[key] ?? key
}

function formatKeyWithModifiers(
  key: string,
  modKey?: boolean,
  shiftKey?: boolean | 'any',
): string {
  const parts: string[] = []
  if (modKey) parts.push('Cmd / Ctrl')
  if (shiftKey === true) parts.push('Shift')
  const label = formatSingleKeyLabel(key)
  // 修飾キー付き英字は大文字表示にする
  parts.push(
    (modKey || shiftKey === true) && label.length === 1
      ? label.toUpperCase()
      : label,
  )
  return parts.join(' + ')
}

/**
 * コマンド ID に紐づく表示用キー表記をバインディング定義から生成する。
 */
export function formatShortcutKeys(commandId: ShortcutCommandId): string {
  if (commandId === 'global.cancel') return 'Escape'

  const globalMatches = GLOBAL_SHORTCUT_BINDINGS.filter(
    (binding) => binding.commandId === commandId,
  )
  if (globalMatches.length > 0) {
    return globalMatches
      .map((binding) =>
        formatKeyWithModifiers(binding.key, binding.modKey, binding.shiftKey),
      )
      .join(' / ')
  }

  const scopedMatch = SCOPED_SHORTCUT_BINDINGS.find(
    (binding) => binding.commandId === commandId,
  )
  if (scopedMatch) {
    if (scopedMatch.scope === 'sequence') {
      return scopedMatch.keys.map(formatSingleKeyLabel).join(', ')
    }
    return scopedMatch.keys
      .map((key) =>
        formatKeyWithModifiers(key, scopedMatch.modKey, scopedMatch.shiftKey),
      )
      .join(' / ')
  }

  return ''
}

/**
 * ショートカットヘルプモーダルのグループ構成。
 * キー表記は原則としてバインディング定義から `formatShortcutKeys` で導出する。
 */
export const SHORTCUT_HELP_GROUPS: readonly ShortcutHelpGroupDef[] = [
  {
    title: 'Card actions',
    entries: [
      { commandId: 'nav.move' },
      { commandId: 'nav.moveEdge' },
      { commandId: 'nav.confirm' },
      { commandId: 'note.toggleSelect' },
      { commandId: 'note.createLinked' },
      { commandId: 'note.copyBody' },
      { commandId: 'note.togglePin' },
      { commandId: 'note.delete' },
      { commandId: 'note.addTags' },
      { commandId: 'note.removeTags' },
      { commandId: 'note.changeColor' },
      { commandId: 'note.create' },
      { commandId: 'note.edit' },
      { commandId: 'note.share' },
      { commandId: 'note.selectAll' },
      { commandId: 'note.undo' },
    ],
  },
  {
    title: 'Display & layout',
    entries: [
      { commandId: 'display.toggleBundleChains' },
      { commandId: 'display.toggleLayout' },
      { commandId: 'display.toggleTheme' },
      { commandId: 'display.toggleSidebar' },
      { commandId: 'display.toggleWorkspaceMenu' },
      { commandId: 'display.toggleAppMenu' },
      { commandId: 'display.toggleSortMenu' },
    ],
  },
  {
    title: 'Search & filter',
    entries: [{ commandId: 'search.focus' }, { commandId: 'search.clear' }],
  },
  {
    title: 'Sync, submit & help',
    entries: [
      { commandId: 'sync.save' },
      { commandId: 'sync.discard' },
      { commandId: 'editor.submit' },
      { commandId: 'global.cancel' },
      { commandId: 'help.open' },
    ],
  },
  {
    title: 'Sidebar & navigation',
    entries: [
      { commandId: 'nav.moveRegion' },
      { commandId: 'sidebar.move', keysOverride: '↑ / ↓' },
      { commandId: 'sidebar.include', keysOverride: 'Enter / i' },
      { commandId: 'sidebar.exclude' },
      { commandId: 'sidebar.togglePinTag', keysOverride: 'p' },
      { commandId: 'sidebar.delete' },
      { commandId: 'sidebar.rename' },
      { commandId: 'sidebar.editDeck' },
      { commandId: 'sidebar.addDeck' },
    ],
  },
  {
    title: 'Focus view',
    entries: [
      { commandId: 'focus.openRelated' },
      { commandId: 'focus.moveRelated' },
      { commandId: 'focus.openSelectedRelated' },
      { commandId: 'focus.close' },
    ],
  },
]
