import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LocalNoteRepository } from './localNoteRepository'

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear: () => store.clear(),
    getItem: (key: string) => store.get(key) ?? null,
    key: (index: number) => Array.from(store.keys())[index] ?? null,
    removeItem: (key: string) => {
      store.delete(key)
    },
    setItem: (key: string, value: string) => {
      store.set(key, value)
    },
  }
}

describe('LocalNoteRepository', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', createMemoryStorage())
  })

  it('中間付箋 B を削除したとき、A.next_note_id を B.next_note_id (C) に繋ぎ直す', async () => {
    const repo = new LocalNoteRepository()
    const c = await repo.createNote({ title: 'C', content: 'note C' })
    const b = await repo.createNote({
      title: 'B',
      content: 'note B',
      next_note_id: c.id,
    })
    const a = await repo.createNote({
      title: 'A',
      content: 'note A',
      next_note_id: b.id,
    })

    await repo.deleteNote(b.id)

    const all = await repo.getAllNotes()
    const updatedA = all.find((n) => n.id === a.id)
    expect(updatedA?.next_note_id).toBe(c.id)
    expect(all.find((n) => n.id === b.id)).toBeUndefined()
  })

  it('末尾付箋を削除したとき、先行付箋の next_note_id を null にする', async () => {
    const repo = new LocalNoteRepository()
    const b = await repo.createNote({ title: 'B', content: 'note B' })
    const a = await repo.createNote({
      title: 'A',
      content: 'note A',
      next_note_id: b.id,
    })

    await repo.deleteNote(b.id)

    const all = await repo.getAllNotes()
    const updatedA = all.find((n) => n.id === a.id)
    expect(updatedA?.next_note_id).toBeNull()
  })

  it('循環参照となる next_note_id の更新を拒否する', async () => {
    const repo = new LocalNoteRepository()
    const b = await repo.createNote({ title: 'B', content: 'note B' })
    const a = await repo.createNote({
      title: 'A',
      content: 'note A',
      next_note_id: b.id,
    })

    await expect(
      repo.updateNote(b.id, { next_note_id: a.id }),
    ).rejects.toThrow()
    await expect(
      repo.updateNote(a.id, { next_note_id: a.id }),
    ).rejects.toThrow()
  })
})
