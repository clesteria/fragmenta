export interface ModalStackEntry {
  id: symbol
  onEscape: () => void
}

/**
 * 表示中モーダル／ダイアログの重なり順を管理し、Escape キー押下時に
 * 常に最前面（スタック末尾）のみを実行するためのスタック。
 */
export class ModalStack {
  private entries: ModalStackEntry[] = []

  push(id: symbol, onEscape: () => void): void {
    const existingIndex = this.entries.findIndex((entry) => entry.id === id)
    if (existingIndex !== -1) {
      this.entries[existingIndex] = { id, onEscape }
      return
    }
    this.entries.push({ id, onEscape })
  }

  updateHandler(id: symbol, onEscape: () => void): void {
    const entry = this.entries.find((item) => item.id === id)
    if (entry) {
      entry.onEscape = onEscape
    }
  }

  remove(id: symbol): void {
    this.entries = this.entries.filter((entry) => entry.id !== id)
  }

  isTop(id: symbol): boolean {
    if (this.entries.length === 0) return false
    return this.entries[this.entries.length - 1].id === id
  }

  triggerTopEscape(): boolean {
    if (this.entries.length === 0) return false
    const top = this.entries[this.entries.length - 1]
    top.onEscape()
    return true
  }

  size(): number {
    return this.entries.length
  }
}

export const defaultModalStack = new ModalStack()
