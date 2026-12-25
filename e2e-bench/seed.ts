import type { Page } from '@playwright/test'

export type NoteColor =
  'default' | 'red' | 'amber' | 'green' | 'blue' | 'purple' | 'gray'

export interface Deck {
  id: string
  name: string
  sort_order?: number
  conditions: {
    includedTagNames: string[]
    excludedTagNames: string[]
    untaggedOnly: boolean
    searchQuery: string
  }
}

export interface WorkspaceMeta {
  id: string
  name: string
  icon: string
  syncFilePath: string
  updatedAt: string
}

export type DatasetScale = 500 | 1000 | 2500

export interface StoredNoteSeed {
  id: string
  user_id: string
  next_note_ids: string[]
  content: string
  color: NoteColor
  is_pinned: boolean
  sort_order?: number
  pinned_sort_order?: number
  image_id?: string | null
  created_at: string
  updated_at: string
  tagIds: string[]
}

export interface TagSeed {
  id: string
  user_id: string
  name: string
}

export interface ImageSeed {
  id: string
  base64Png: string
}

export interface BenchmarkDatasetMeta {
  totalNotes: number
  totalTags: number
  highFreqTagName: string
  highFreqTagCount: number
  lowFreqTagName: string
  lowFreqTagCount: number
  highFreqDeckName: string
  targetNoteId: string
  targetNoteContentPrefix: string
  imageNoteCount: number
  n1nGroupCount: number
  serialGroupCount: number
}

export interface BenchmarkDataset {
  scale: DatasetScale
  workspaces: WorkspaceMeta[]
  notes: StoredNoteSeed[]
  tags: TagSeed[]
  decks: Deck[]
  images: ImageSeed[]
  meta: BenchmarkDatasetMeta
}

/**
 * 決定論的 PRNG（Mulberry32）。
 */
function createRng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const tmp = items[i]
    items[i] = items[j]
    items[j] = tmp
  }
  return items
}

// --- 軽量 PNG 生成（無圧縮 DEFLATE store ブロック） ---

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function adler32(bytes: Uint8Array): number {
  let a = 1
  let b = 0
  for (let i = 0; i < bytes.length; i++) {
    a = (a + bytes[i]) % 65521
    b = (b + a) % 65521
  }
  return ((b << 16) | a) >>> 0
}

function writeU32BE(buf: Uint8Array, offset: number, value: number): void {
  buf[offset] = (value >>> 24) & 0xff
  buf[offset + 1] = (value >>> 16) & 0xff
  buf[offset + 2] = (value >>> 8) & 0xff
  buf[offset + 3] = value & 0xff
}

function makePngChunk(type: string, data: Uint8Array): Uint8Array {
  const chunk = new Uint8Array(12 + data.length)
  writeU32BE(chunk, 0, data.length)
  for (let i = 0; i < 4; i++) {
    chunk[4 + i] = type.charCodeAt(i)
  }
  chunk.set(data, 8)
  const crcInput = chunk.subarray(4, 8 + data.length)
  writeU32BE(chunk, 8 + data.length, crc32(crcInput))
  return chunk
}

/**
 * 外部ライブラリなしで有効な RGBA PNG の Base64 文字列を生成する。
 */
function createPatternPngBase64(
  width: number,
  height: number,
  r: number,
  g: number,
  b: number,
): string {
  // 生スキャンライン（先頭フィルタバイト 0 + RGBA）
  const stride = 1 + width * 4
  const raw = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride
    raw[rowStart] = 0
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4
      const stripe = ((x >> 4) + (y >> 4)) % 2 === 0
      raw[px] = stripe ? r : Math.max(0, r - 32)
      raw[px + 1] = stripe ? g : Math.max(0, g - 24)
      raw[px + 2] = stripe ? b : Math.min(255, b + 24)
      raw[px + 3] = 255
    }
  }

  // zlib コンテナ（無圧縮 DEFLATE store ブロック分割、最大 65535B）
  const blocks: Uint8Array[] = [new Uint8Array([0x78, 0x01])]
  const maxBlock = 65535
  for (let offset = 0; offset < raw.length; offset += maxBlock) {
    const len = Math.min(maxBlock, raw.length - offset)
    const isFinal = offset + len >= raw.length ? 1 : 0
    const header = new Uint8Array(5)
    header[0] = isFinal
    header[1] = len & 0xff
    header[2] = (len >>> 8) & 0xff
    const nlen = ~len & 0xffff
    header[3] = nlen & 0xff
    header[4] = (nlen >>> 8) & 0xff
    blocks.push(header, raw.subarray(offset, offset + len))
  }
  const adler = new Uint8Array(4)
  writeU32BE(adler, 0, adler32(raw))
  blocks.push(adler)

  const idatTotal = blocks.reduce((sum, part) => sum + part.length, 0)
  const idatData = new Uint8Array(idatTotal)
  let idatPos = 0
  for (const part of blocks) {
    idatData.set(part, idatPos)
    idatPos += part.length
  }

  const ihdr = new Uint8Array(13)
  writeU32BE(ihdr, 0, width)
  writeU32BE(ihdr, 4, height)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])
  const ihdrChunk = makePngChunk('IHDR', ihdr)
  const idatChunk = makePngChunk('IDAT', idatData)
  const iendChunk = makePngChunk('IEND', new Uint8Array(0))

  const png = new Uint8Array(
    signature.length + ihdrChunk.length + idatChunk.length + iendChunk.length,
  )
  let pos = 0
  png.set(signature, pos)
  pos += signature.length
  png.set(ihdrChunk, pos)
  pos += ihdrChunk.length
  png.set(idatChunk, pos)
  pos += idatChunk.length
  png.set(iendChunk, pos)

  return Buffer.from(png).toString('base64')
}

const IMAGE_VARIANTS: Array<{
  width: number
  height: number
  r: number
  g: number
  b: number
}> = [
  { width: 160, height: 120, r: 92, g: 138, b: 196 },
  { width: 200, height: 150, r: 112, g: 168, b: 132 },
  { width: 240, height: 135, r: 196, g: 142, b: 96 },
  { width: 180, height: 180, r: 154, g: 124, b: 186 },
  { width: 220, height: 140, r: 124, g: 156, b: 172 },
]

const CACHED_PNG_BASE64 = IMAGE_VARIANTS.map((v) =>
  createPatternPngBase64(v.width, v.height, v.r, v.g, v.b),
)

const SENTENCE_FRAGMENTS = [
  '設計メモの整理を進めながら、状態管理と描画の境界を見直す。',
  'Masonry レイアウトの再計算コストは画像デコードと連動する。',
  'タグの共起カウント集計を高速化し、フィルタ切替を滑らかに保つ。',
  '連結ノートの参照解決を事前に整理し、不要な再レンダリングを抑える。',
  'IndexedDB の画像キャッシュから ObjectURL を生成して表示する。',
  '検索クエリと除外タグの組み合わせ時も UI の応答性を維持したい。',
  '変更対象の付箋だけを局所更新し、他のカードへの影響を最小化する。',
  '実測ベースラインを取得してから最適化や移行の判断を下す方針にする。',
]

const NOTE_COLORS: NoteColor[] = [
  'default',
  'default',
  'default',
  'amber',
  'blue',
  'green',
  'purple',
  'red',
  'gray',
]

/**
 * 50〜120 文字前後の本文を固定シードで生成する。
 */
function buildNoteContent(
  index: number,
  rng: () => number,
  prefix?: string,
): string {
  const head = prefix ?? `ノート#${String(index + 1).padStart(4, '0')} `
  let text = head
  while ([...text].length < 55) {
    const frag =
      SENTENCE_FRAGMENTS[Math.floor(rng() * SENTENCE_FRAGMENTS.length)]
    text += (text.endsWith(' ') ? '' : ' ') + frag
  }
  const targetLen = 55 + Math.floor(rng() * 61) // 55〜115文字
  const chars = [...text]
  if (chars.length > targetLen) {
    return chars.slice(0, targetLen).join('')
  }
  return text
}

const SEED_BY_SCALE: Record<DatasetScale, number> = {
  500: 0x5f3759df,
  1000: 0x9e3779b9,
  2500: 0x7f4a7c15,
}

/**
 * 指定件数（500 / 1000 / 2500）の固定シードベンチマークデータセットを生成する。
 */
export function buildBenchmarkDataset(scale: DatasetScale): BenchmarkDataset {
  const rng = createRng(SEED_BY_SCALE[scale])
  const noteCount = scale
  const scaleFactor = noteCount / 500
  const tagCount = Math.round(noteCount * 0.2) // 500->100, 1000->200, 2500->500
  const userId = 'local-user'

  // タグ生成（bench-tag-001 〜）
  const tags: TagSeed[] = Array.from({ length: tagCount }, (_, i) => ({
    id: `bench-tag-${String(i + 1).padStart(3, '0')}`,
    user_id: userId,
    name: `bench-tag-${String(i + 1).padStart(3, '0')}`,
  }))

  // 1ノートあたりのタグ付与数分布（3〜7個）
  // 6以上: 8% (6個 5%, 7個 3%), 5個: 12%, 3・4個: 80% (3個 40%, 4個 40%)
  const tagCountsPerNote: number[] = []
  const count6 = Math.round(noteCount * 0.05)
  const count7 = Math.round(noteCount * 0.03)
  const count5 = Math.round(noteCount * 0.12)
  const count3 = Math.round(noteCount * 0.4)
  const count4 = noteCount - count6 - count7 - count5 - count3
  for (let i = 0; i < count3; i++) tagCountsPerNote.push(3)
  for (let i = 0; i < count4; i++) tagCountsPerNote.push(4)
  for (let i = 0; i < count5; i++) tagCountsPerNote.push(5)
  for (let i = 0; i < count6; i++) tagCountsPerNote.push(6)
  for (let i = 0; i < count7; i++) tagCountsPerNote.push(7)
  shuffleInPlace(tagCountsPerNote, rng)

  // タグの勾配重み（Zipf 風）
  const weights = tags.map((_, i) => 1 / Math.pow(i + 1.5, 1.25))
  const totalWeight = weights.reduce((a, b) => a + b, 0)
  const cumulativeWeights: number[] = []
  let acc = 0
  for (const w of weights) {
    acc += w / totalWeight
    cumulativeWeights.push(acc)
  }

  function pickWeightedTagIndex(): number {
    const r = rng()
    let lo = 0
    let hi = cumulativeWeights.length - 1
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (cumulativeWeights[mid] < r) lo = mid + 1
      else hi = mid
    }
    return lo
  }

  // 全タグが最低 1 回以上出現するよう管理しながらタグを割り当て
  const noteTagIndices: number[][] = Array.from({ length: noteCount }, () => [])
  const tagUsageCounts = new Array<number>(tagCount).fill(0)

  for (let n = 0; n < noteCount; n++) {
    const needed = tagCountsPerNote[n]
    const chosen = new Set<number>()
    // 高頻度タグ（0番目）は上位約45%のノートに出現させてフィルタ計測を安定化
    if (n % 2 === 0 && chosen.size < needed) {
      chosen.add(0)
    }
    while (chosen.size < needed) {
      chosen.add(pickWeightedTagIndex())
    }
    for (const idx of chosen) {
      noteTagIndices[n].push(idx)
      tagUsageCounts[idx]++
    }
  }

  // 未出現タグを末尾側ノートの重複しない枠と入れ替えて全タグ出現を保証
  let patchCursor = noteCount - 1
  for (let t = 0; t < tagCount; t++) {
    if (tagUsageCounts[t] > 0) continue
    while (noteTagIndices[patchCursor].includes(t)) {
      patchCursor = (patchCursor - 1 + noteCount) % noteCount
    }
    const list = noteTagIndices[patchCursor]
    const removed = list[list.length - 1]
    list[list.length - 1] = t
    tagUsageCounts[removed]--
    tagUsageCounts[t]++
    patchCursor = (patchCursor - 1 + noteCount) % noteCount
  }

  // 低頻度タグを選定（出現回数 3〜15 回のうち最も後ろのタグ、なければ最小出現タグ）
  let lowFreqIdx = tagCount - 1
  let bestLowCount = Infinity
  for (let t = tagCount - 1; t >= 1; t--) {
    const c = tagUsageCounts[t]
    if (c >= 3 && c <= 15) {
      lowFreqIdx = t
      break
    }
    if (c >= 1 && c < bestLowCount) {
      bestLowCount = c
      lowFreqIdx = t
    }
  }
  const lowFreqTagCount = tagUsageCounts[lowFreqIdx]

  // 画像割り当て（全体の 1 割: 500->50, 1000->100）
  const imageNoteCount = Math.round(noteCount * 0.1)
  const imageIndexSet = new Set<number>()
  const step = Math.floor(noteCount / imageNoteCount)
  for (let i = 0; i < imageNoteCount; i++) {
    imageIndexSet.add((i * step + 1) % noteCount)
  }
  // 端数が出た場合の補填
  for (let i = 1; imageIndexSet.size < imageNoteCount && i < noteCount; i++) {
    imageIndexSet.add(i)
  }

  // 連結グループ（N:1:N グループと 3〜5件の直列グループ）
  const nextIdsMap = new Map<number, string[]>()
  let cursor = 20 // 先頭ノートは操作対象用に単独のまま残す

  const n1nGroupCount = 2 * scaleFactor
  for (let g = 0; g < n1nGroupCount; g++) {
    // 4件 -> 1件(hub) -> 5件 = 計10件
    const up = [cursor, cursor + 1, cursor + 2, cursor + 3]
    const hub = cursor + 4
    const down = [cursor + 5, cursor + 6, cursor + 7, cursor + 8, cursor + 9]
    cursor += 10
    for (const u of up) {
      nextIdsMap.set(u, [`bench-note-${String(hub).padStart(4, '0')}`])
    }
    nextIdsMap.set(
      hub,
      down.map((d) => `bench-note-${String(d).padStart(4, '0')}`),
    )
  }

  const serialGroupCount = 6 * scaleFactor
  const serialLengths = [3, 4, 5]
  for (let g = 0; g < serialGroupCount; g++) {
    const len = serialLengths[g % serialLengths.length]
    for (let k = 0; k < len - 1; k++) {
      nextIdsMap.set(cursor + k, [
        `bench-note-${String(cursor + k + 1).padStart(4, '0')}`,
      ])
    }
    cursor += len
  }

  const targetNoteId = 'bench-note-0000'
  const targetNoteContentPrefix = 'BENCH_TARGET_0000 '

  const baseTimestamp = Date.parse('2026-12-01T00:00:00.000Z')
  const notes: StoredNoteSeed[] = []
  const images: ImageSeed[] = []
  let imgSeq = 0

  for (let i = 0; i < noteCount; i++) {
    const id = `bench-note-${String(i).padStart(4, '0')}`
    const ts = new Date(baseTimestamp - i * 60_000).toISOString()
    let imageId: string | null = null
    if (imageIndexSet.has(i)) {
      imageId = `bench-img-${String(imgSeq).padStart(3, '0')}`
      images.push({
        id: imageId,
        base64Png: CACHED_PNG_BASE64[imgSeq % CACHED_PNG_BASE64.length],
      })
      imgSeq++
    }

    notes.push({
      id,
      user_id: userId,
      next_note_ids: nextIdsMap.get(i) ?? [],
      content: buildNoteContent(
        i,
        rng,
        i === 0 ? targetNoteContentPrefix : undefined,
      ),
      color: NOTE_COLORS[i % NOTE_COLORS.length],
      is_pinned: i >= 1 && i <= 2 * scaleFactor,
      image_id: imageId,
      created_at: ts,
      updated_at: ts,
      tagIds: noteTagIndices[i].map((idx) => tags[idx].id),
    })
  }

  const highFreqTagName = tags[0].name
  const lowFreqTagName = tags[lowFreqIdx].name
  const highFreqDeckName = 'ベンチ高頻度デッキ'

  const decks: Deck[] = [
    {
      id: 'bench-deck-high',
      name: highFreqDeckName,
      sort_order: 0,
      conditions: {
        includedTagNames: [highFreqTagName],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
      },
    },
    {
      id: 'bench-deck-combo',
      name: 'ベンチ複合デッキ',
      sort_order: 1,
      conditions: {
        includedTagNames: [tags[1].name, tags[2].name],
        excludedTagNames: [],
        untaggedOnly: false,
        searchQuery: '',
      },
    },
  ]

  const workspaces: WorkspaceMeta[] = [
    {
      id: 'ws-guide',
      name: `Bench ${noteCount}`,
      icon: 'book-open',
      syncFilePath: 'data/ws-guide.json',
      updatedAt: '2026-12-01T00:00:00.000Z',
    },
  ]

  return {
    scale,
    workspaces,
    notes,
    tags,
    decks,
    images,
    meta: {
      totalNotes: noteCount,
      totalTags: tagCount,
      highFreqTagName,
      highFreqTagCount: tagUsageCounts[0],
      lowFreqTagName,
      lowFreqTagCount,
      highFreqDeckName,
      targetNoteId,
      targetNoteContentPrefix,
      imageNoteCount: images.length,
      n1nGroupCount,
      serialGroupCount,
    },
  }
}

/**
 * localStorage（ワークスペース一覧）および IndexedDB（fragmenta_snapshots_v1 / fragmenta_images_v1）へベンチマークデータを投入する。
 * アプリ起動前に呼び出すため、まずオリジンを開いた状態で実行する。
 */
export async function seedBenchmarkWorkspace(
  page: Page,
  dataset: BenchmarkDataset,
): Promise<void> {
  await page.evaluate(async (payload) => {
    localStorage.clear()
    localStorage.setItem(
      'fragmenta_workspaces_v1',
      JSON.stringify(payload.workspaces),
    )
    localStorage.setItem('fragmenta_active_workspace_v1', 'ws-guide')

    const tagById = new Map(payload.tags.map((t) => [t.id, t.name]))
    const exportedNotes = payload.notes.map(({ tagIds, ...rest }) => ({
      ...rest,
      tags: tagIds
        .map((id) => tagById.get(id))
        .filter((name): name is string => typeof name === 'string'),
    }))

    const snapDb = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('fragmenta_snapshots_v1', 1)
      req.onupgradeneeded = () => {
        const d = req.result
        if (!d.objectStoreNames.contains('snapshots')) {
          d.createObjectStore('snapshots')
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })

    await new Promise<void>((resolve, reject) => {
      const tx = snapDb.transaction('snapshots', 'readwrite')
      const store = tx.objectStore('snapshots')
      store.clear()
      store.put(
        {
          notes: exportedNotes,
          decks: payload.decks,
          revision: null,
          updatedAt: new Date().toISOString(),
        },
        'local:ws-guide',
      )
      tx.oncomplete = () => {
        snapDb.close()
        resolve()
      }
      tx.onerror = () => {
        snapDb.close()
        reject(tx.error)
      }
    })

    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('fragmenta_images_v1', 1)
      req.onupgradeneeded = () => {
        const d = req.result
        if (!d.objectStoreNames.contains('images')) {
          d.createObjectStore('images', { keyPath: 'id' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })

    const decodedImages = payload.images.map((img) => {
      const binary = atob(img.base64Png)
      const bytes = new Uint8Array(binary.length)
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i)
      }
      return {
        id: img.id,
        buffer: bytes.buffer,
      }
    })

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('images', 'readwrite')
      const store = tx.objectStore('images')
      store.clear()
      const now = Date.now()
      const iso = new Date(now).toISOString()
      for (const item of decodedImages) {
        store.put({
          id: item.id,
          buffer: item.buffer,
          mimeType: 'image/png',
          updatedAt: iso,
          lastAccessedAt: now,
          sizeBytes: item.buffer.byteLength,
        })
      }
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        reject(tx.error)
      }
    })
  }, dataset)
}
