import { resolveRuntimeLocale, type Locale } from '../domain/i18n'
import type { Note, Tag } from '../types'

export { getDemoWorkspaces } from './demoWorkspaces'

const LOCAL_USER_ID = 'local-user'

export interface DemoSeedBundle {
  tags: Tag[]
  notes: Note[]
}

function tagById(id: string, pool: Tag[]): Tag {
  const found = pool.find((t) => t.id === id)
  if (!found) {
    throw new Error(`Demo tag not found: ${id}`)
  }
  return found
}

// ============================================================================
// 1. 使い方・基本操作ワークスペース (wsguide)
// ============================================================================

const DEMO_GUIDE_TAGS_JA: Tag[] = [
  { id: 'tag-concept', user_id: LOCAL_USER_ID, name: '基本概念' },
  { id: 'tag-filter', user_id: LOCAL_USER_ID, name: '検索・絞り込み' },
  { id: 'tag-link', user_id: LOCAL_USER_ID, name: '連結・関連' },
  { id: 'tag-edit', user_id: LOCAL_USER_ID, name: '編集・整理' },
  { id: 'tag-media', user_id: LOCAL_USER_ID, name: '画像' },
  { id: 'tag-settings', user_id: LOCAL_USER_ID, name: '設定' },
]

const DEMO_GUIDE_NOTES_JA: Note[] = [
  {
    id: 'guide-schema-backup-notice',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**重要: スキーマ変更とバックアップ**\n\n本アプリは自動マイグレーションを保証せず、ローカル・リモート双方に破壊的変更が入る場合があります。更新前やデモ環境の利用時は、必ず `Export` でバックアップを取得してください。',
    color: 'amber',
    is_pinned: true,
    created_at: '2026-12-25T09:00:00.000Z',
    updated_at: '2026-12-25T09:00:00.000Z',
    tags: [tagById('tag-settings', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-welcome',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**fragmenta の基本概念**\n\n1 枚あたり **256 文字まで**の短い Card で思考を書き留め、Tag・Color・Chain（連結）で知識を束ねる個人用カードアプリです。',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-10T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-concept', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-start-workspace',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-workspace'],
    content:
      '**Getting Started（Workspace の追加と整理）**\n\n実際に使い始める際は、左上の Workspace メニューから新しい Workspace を追加して Card を書き留めてください。初期状態の 3 つの Workspace は不要になったら削除して問題ありません。',
    color: 'purple',
    is_pinned: true,
    created_at: '2026-11-10T09:15:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-concept', DEMO_GUIDE_TAGS_JA),
      tagById('tag-settings', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-workspace',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-microblog-example'],
    content:
      '**Workspace と初期データ**\n\n左上の Workspace 切替から複数の空間を切り替えられます。詳細な連携や環境変数の解説は「設定詳細・連携」、作例は「日常ログ（マイクロブログ例）」に用意しています。',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-10T09:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-settings', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-microblog-example',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**マイクロブログ風 Workspace の例**\n\nWorkspace 設定で日付表示や閲覧専用時の作成日時降順ソートを有効にすると、日記・ログ用途にも使えます。初期状態の「日常ログ（マイクロブログ例）」がその設定例です。',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-10T09:45:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-concept', DEMO_GUIDE_TAGS_JA),
      tagById('tag-settings', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-facet-include',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-facet-exclude'],
    content:
      '**Tag・Color での絞り込み**\n\n左サイドバーの Tag・Image・Chained・Untagged・下部の Color をクリックすると一覧を絞り込めます。トップバー左の検索ボタン（`/`）の Search 入力と組み合わせることも可能です。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-facet-exclude',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-breadcrumb'],
    content:
      '**除外絞り込みと Untagged**\n\nTag・Image・Chained・Untagged・Color を右クリックまたは長押しして Exclude を選ぶと、該当条件を除外して表示できます。Tag なしの Card は Untagged から確認します。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-breadcrumb',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-deck'],
    content:
      '**パンくずバーでの解除と Deck 保存**\n\n適用中の条件はパンくずバー（モバイルは検索ウィンドウ内）に並び、個別解除や `Clear all`（Search を含む一括解除）ができます。PC は右クリック、モバイルは `Add deck` で条件を Deck 保存できます。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T11:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-deck',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-deck-compose'],
    content:
      '**Deck（検索条件の保存）**\n\n保存した絞り込み・検索条件を Deck として左サイドバーからワンクリックで呼び出せます。メニューから除外指定や並び替え・Edit も可能です。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-16T21:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-deck-compose',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Deck の組み合わせ**\n\nDeck の編集画面では、Tag や Color に加えて「他の Deck」を含める・除外する条件も設定できます。循環参照になる組み合わせは自動で防止されます。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-16T21:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-tag-manage',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Tag の整理**\n\nSidebar の Tags 横にある Organize を押すと操作バーが現れ、選択した Tag の名称変更（1 件時 Rename）や一括削除（Delete）ができます。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-12T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-edit', DEMO_GUIDE_TAGS_JA),
      tagById('tag-filter', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-chain-focus',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-chain-edit', 'guide-bundle', 'guide-related'],
    content:
      '**Chain と Focus**\n\nCard をクリックすると連結された Card を表示する Focus モーダルが開きます。PC では左右 3 カラム、狭幅では縦並びで表示され、クリックや方向キーで Focus を移動できます。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-13T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_JA),
      tagById('tag-concept', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-chain-edit',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Chain の作成と 256 文字制限**\n\nEdit 画面やカーソル表示時の右下ボタン（New linked card / 既存リンク追加）で Chain を広げられます。可視 256 文字を超える内容は次の Card へ分割して繋ぎます。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-13T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_JA),
      tagById('tag-edit', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-bundle',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**束ね表示（Bundle）**\n\n右上メニューの Bundle chained cards（または `Shift+C`）を有効にすると、Chain で連結された Card を一覧上で 1 つの束としてまとめて表示できます。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-13T10:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_JA),
      tagById('tag-concept', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-related',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**関連 Card の探索**\n\nFocus ビューで Card 直下の Related ボタンをクリックすると、共通 Tag を持つ別 Card が一覧表示され、直接 Chain で繋いでいない関連メモも見つけられます。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-13T11:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_JA),
      tagById('tag-filter', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-markdown',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-markdown-links'],
    content:
      '**Markdown (1/5) 装飾**\n\n~~~\n**強強調** / _強調_ / ~~打消~~\n~~~\n\n~~~\n`インラインコード`\n~~~\n\n`\\` で記号をエスケープできます。見出し・表・生 HTML は非対応です。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-markdown-links',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-markdown-lists'],
    content:
      '**Markdown (2/5) リンク**\n\n~~~\n[ラベル](url)\n~~~\n\n~~~\nhttps://... (自動URL)\n~~~',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:31:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-markdown-lists',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-markdown-quotes'],
    content:
      '**Markdown (3/5) リスト**\n\n~~~\n- 箇条書き\n~~~\n\n~~~\n1. 番号付きリスト\n~~~\n\n入れ子には非対応で、1 段のみ使用できます。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:32:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-markdown-quotes',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-markdown-code'],
    content:
      '**Markdown (4/5) 引用**\n\n~~~\n""引用"" / ""引用""(url)\n~~~\n\n~~~\n> 引用文\n~~~\n\n~~~\n> 引用文\n[url | 作品 | 著者]\n~~~\n\n出典行は直後行に記述します。各項目は個別に省略できます。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:33:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-markdown-code',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Markdown (5/5) コードブロック**\n\n~~~~\n```\nコードブロック\n```\n~~~~\n\n`~~~` も使用できます。4文字以上で囲むと内側に3文字のフェンスを書けます。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:34:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-image',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**画像の添付とプレビュー**\n\nEdit 画面で画像の選択・貼り付け・D&D が可能です。長辺最大 1200px の WebP に自動変換・軽量化され、Card 上の画像クリックで拡大プレビューできます。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-media', DEMO_GUIDE_TAGS_JA),
      tagById('tag-edit', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-sort',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-bulk-edit'],
    content:
      '**並び替え（ソートメニュー）**\n\nトップバー右上のソートメニュー（`Shift+S`）から表示順を切り替えられます。Custom では Pin 優先を行わず、全件表示時に選択 Card の D&D や `Move`（Top / Bottom）で並び替えできます。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-15T09:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-bulk-edit',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-delete-undo'],
    content:
      '**複数選択と一括編集**\n\nCard を長押し／`Cmd/Ctrl`+クリック／`Space` で選択すると、右下ボタンから一括 Tag 追加・解除、`Move`（Custom 時）、Color 変更、Pin、削除を行えます。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-15T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_JA)],
  },
  {
    id: 'guide-delete-undo',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**削除と取り消し（Undo）**\n\nCard の削除・一括編集の直後はトーストまたは `Cmd/Ctrl+Z` で取り消せます。Chain の中間 Card を削除した場合、前後のリンクは自動で再連結されます。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-15T10:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-edit', DEMO_GUIDE_TAGS_JA),
      tagById('tag-link', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-share-link',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**共有リンク（Permalink）**\n\n`VITE_ENABLE_SHARE_LINK=true` の環境では、`s` キーや Card メニューから個別 Card を直接開く共有 URL（`?ws=<id>&note=<uuid>`）をコピーできます。',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-16T19:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_JA),
      tagById('tag-settings', DEMO_GUIDE_TAGS_JA),
    ],
  },
  {
    id: 'guide-untagged',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Untagged の実例（Tag なし）**\n\nこの Card 自体に Tag は付いていません。一時メモをこのまま置き、左サイドバーの Untagged から見返して後で整理・Tag 付けする運用のサンプルです。',
    color: 'red',
    is_pinned: false,
    created_at: '2026-11-16T20:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [],
  },
  {
    id: 'guide-shortcuts',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**キーボードショートカット**\n\n代表キー: `n` 新規 / `e` 編集 / `/` 検索 / `Shift+B` Sidebar / `Shift+L` Layout / `Shift+T` Theme / `Shift+C` Bundle / `Shift+S` Sort / `Cmd/Ctrl+Z` Undo。\n\n全キー一覧は **`?` モーダル**で確認できます。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-16T22:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_JA)],
  },
]

const DEMO_GUIDE_TAGS_EN: Tag[] = [
  { id: 'tag-concept', user_id: LOCAL_USER_ID, name: 'Concepts' },
  { id: 'tag-filter', user_id: LOCAL_USER_ID, name: 'Filter & Search' },
  { id: 'tag-link', user_id: LOCAL_USER_ID, name: 'Chain & Related' },
  { id: 'tag-edit', user_id: LOCAL_USER_ID, name: 'Edit & Organize' },
  { id: 'tag-media', user_id: LOCAL_USER_ID, name: 'Media' },
  { id: 'tag-settings', user_id: LOCAL_USER_ID, name: 'Settings' },
]

const DEMO_GUIDE_NOTES_EN: Note[] = [
  {
    id: 'guide-schema-backup-notice',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Notice: Schema Changes & Backups**\n\nAutomatic migrations are not guaranteed, and breaking schema changes may affect local or remote data. Always back up with `Export` before upgrading or when using the demo environment.',
    color: 'amber',
    is_pinned: true,
    created_at: '2026-12-25T09:00:00.000Z',
    updated_at: '2026-12-25T09:00:00.000Z',
    tags: [tagById('tag-settings', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-welcome',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**fragmenta Core Concepts**\n\nA personal card app for capturing thoughts in short Cards (**up to 256 chars**) and organizing knowledge with Tags, Colors, and Chains.',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-10T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-concept', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-start-workspace',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-workspace'],
    content:
      '**Getting Started (Your Workspace)**\n\nAdd a new Workspace from the top-left menu and write your Cards there. Feel free to delete the 3 initial sample Workspaces whenever you no longer need them.',
    color: 'purple',
    is_pinned: true,
    created_at: '2026-11-10T09:15:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-concept', DEMO_GUIDE_TAGS_EN),
      tagById('tag-settings', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-workspace',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-microblog-example'],
    content:
      '**Workspaces & Initial Data**\n\nSwitch spaces from the top-left Workspace menu. Detailed sync & env docs live in "Settings & Sync", and a microblog example is in "Daily Log (Microblog)".',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-10T09:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-settings', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-microblog-example',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Microblog Workspace Example**\n\nEnable note date display and created-date descending sort for read-only mode in Workspace settings to use it like a blog. Check "Daily Log (Microblog)" for an example.',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-10T09:45:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-concept', DEMO_GUIDE_TAGS_EN),
      tagById('tag-settings', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-facet-include',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-facet-exclude'],
    content:
      '**Filtering by Tag & Color**\n\nClick any Tag, Image, Chained, Untagged, or bottom Color in the left sidebar to filter Cards. Combine multiple filters with Search (`/` or the top-left icon).',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-facet-exclude',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-breadcrumb'],
    content:
      '**Exclude Filters & Untagged**\n\nRight-click or long-press a Tag, Image, Chained, Untagged, or Color and choose Exclude to hide matching items. Cards without Tags appear under Untagged.',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-breadcrumb',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-deck'],
    content:
      '**Clearing Filters & Saving Decks**\n\nActive filters appear in the breadcrumb bar (or search window on mobile). Click chips to remove individually, or `Clear all` (including Search). Right-click the bar on PC or tap `Add deck` on mobile to save as a Deck.',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T11:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-deck',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-deck-compose'],
    content:
      '**Decks (Saved Filters)**\n\nRecall saved sidebar filters and search queries in one click from Decks in the left sidebar. Exclude, reorder, or Edit Decks from their menu.',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-16T21:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-deck-compose',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Composing Decks**\n\nIn the Deck editor, you can include or exclude other Decks alongside Tags and Colors. Circular references are prevented automatically.',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-16T21:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-filter', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-tag-manage',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Organizing Tags**\n\nClick Organize next to Tags in the sidebar to open the action bar for renaming a single Tag (`Rename`) or batch deleting selected Tags (`Delete`).',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-12T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-edit', DEMO_GUIDE_TAGS_EN),
      tagById('tag-filter', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-chain-focus',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-chain-edit', 'guide-bundle', 'guide-related'],
    content:
      '**Chains & Focus**\n\nClick a Card to open Focus view showing connected Chains (3 columns on PC, vertical on narrow screens). Click or use arrow keys to move Focus.',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-13T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_EN),
      tagById('tag-concept', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-chain-edit',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Creating Chains & 256-Char Limit**\n\nUse New linked card or add existing links from Edit or cursor actions to grow a Chain. Split longer thoughts across linked Cards within 256 visible chars each.',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-13T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_EN),
      tagById('tag-edit', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-bundle',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Bundling Chained Cards**\n\nEnable Bundle chained cards from the top-right menu (or press `Shift+C`) to group connected Chains together in the grid view.',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-13T10:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_EN),
      tagById('tag-concept', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-related',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Exploring Related Cards**\n\nClick the Related button below the Card in Focus view to list other Cards sharing the same Tags, helping you discover unlinked connections.',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-13T11:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_EN),
      tagById('tag-filter', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-markdown',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-markdown-links'],
    content:
      '**Markdown (1/5) Inline**\n\n~~~\n**strong** / _em_ / ~~strike~~\n~~~\n\n~~~\n`inline code`\n~~~\n\nUse `\\` to escape symbols. No headings, tables, or raw HTML.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-markdown-links',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-markdown-lists'],
    content:
      '**Markdown (2/5) Links**\n\n~~~\n[label](url)\n~~~\n\n~~~\nhttps://... (auto-URL)\n~~~',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:31:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-markdown-lists',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-markdown-quotes'],
    content:
      '**Markdown (3/5) Lists**\n\n~~~\n- bullet list\n~~~\n\n~~~\n1. ordered list\n~~~\n\nOnly a single level is supported (no nesting).',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:32:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-markdown-quotes',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-markdown-code'],
    content:
      '**Markdown (4/5) Quotes**\n\n~~~\n""quote"" / ""quote""(url)\n~~~\n\n~~~\n> blockquote\n~~~\n\n~~~\n> blockquote\n[url | work | author]\n~~~\n\nPut the citation line right after `>`. Any item can be omitted.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:33:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-markdown-code',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Markdown (5/5) Code Blocks**\n\n~~~~\n```\ncode block\n```\n~~~~\n\n`~~~` works too. Use 4+ chars to include a 3-char fence inside.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T09:34:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-image',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Image Attachments & Preview**\n\nAttach images in Edit via file picker, paste, or drag-and-drop. Images convert to WebP (max 1200px) and open in a lightbox when clicked.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-media', DEMO_GUIDE_TAGS_EN),
      tagById('tag-edit', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-sort',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-bulk-edit'],
    content:
      '**Sorting Cards**\n\nUse the sort menu at the top-right bar (`Shift+S`) to switch order. In `Custom`, Pin priority is ignored and you can reorder selected Cards via drag-and-drop or `Move` (Top / Bottom) when unfiltered.',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-15T09:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-bulk-edit',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-delete-undo'],
    content:
      '**Multi-Select & Bulk Edit**\n\nLong-press, `Cmd/Ctrl`+click, or press `Space` on Cards to select them, then use the bottom-right actions for bulk Tag add/remove, `Move` (in `Custom`), Color, Pin, or Delete.',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-15T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_EN)],
  },
  {
    id: 'guide-delete-undo',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Delete & Undo**\n\nUndo deletions or bulk edits right after via the toast or `Cmd/Ctrl+Z`. Deleting a middle Card in a Chain automatically reconnects its parent and child links.',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-15T10:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-edit', DEMO_GUIDE_TAGS_EN),
      tagById('tag-link', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-share-link',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Share Links (Permalinks)**\n\nWhen `VITE_ENABLE_SHARE_LINK=true`, press `s` or use the Card menu to copy a direct link (`?ws=<id>&note=<uuid>`) that opens that Card.',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-16T19:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('tag-link', DEMO_GUIDE_TAGS_EN),
      tagById('tag-settings', DEMO_GUIDE_TAGS_EN),
    ],
  },
  {
    id: 'guide-untagged',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Untagged Card Example**\n\nThis Card itself has no Tags. Leave quick thoughts untagged, find them later under Untagged in the left sidebar, and organize them in batches.',
    color: 'red',
    is_pinned: false,
    created_at: '2026-11-16T20:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [],
  },
  {
    id: 'guide-shortcuts',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Keyboard Shortcuts**\n\nKey actions: `n` New / `e` Edit / `/` Search / `Shift+B` Sidebar / `Shift+L` Layout / `Shift+T` Theme / `Shift+C` Bundle / `Shift+S` Sort / `Cmd/Ctrl+Z` Undo.\n\nPress **`?`** for the full shortcut list.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-16T22:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('tag-edit', DEMO_GUIDE_TAGS_EN)],
  },
]

// ============================================================================
// 2. 設定詳細・連携ワークスペース (wssettings)
// ============================================================================

const DEMO_SETTINGS_TAGS_JA: Tag[] = [
  { id: 'settings-tag-storage', user_id: LOCAL_USER_ID, name: 'Storage' },
  { id: 'settings-tag-gitlab', user_id: LOCAL_USER_ID, name: 'GitLab' },
  { id: 'settings-tag-s3', user_id: LOCAL_USER_ID, name: 'S3互換' },
  { id: 'settings-tag-public', user_id: LOCAL_USER_ID, name: '公開配信' },
  { id: 'settings-tag-backup', user_id: LOCAL_USER_ID, name: 'バックアップ' },
  { id: 'settings-tag-theme', user_id: LOCAL_USER_ID, name: 'Theme' },
  { id: 'settings-tag-ws', user_id: LOCAL_USER_ID, name: 'Workspace' },
]

const DEMO_SETTINGS_NOTES_JA: Note[] = [
  {
    id: 'settings-local-default',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**標準保存先（Local）**\n\n初期状態ではブラウザ内の Local Storage と IndexedDB に保存されます。右上メニューから Theme・Language・Export・Import を、Workspace 編集から保存先を操作できます。',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-18T09:00:00.000Z',
    updated_at: '2026-11-25T09:00:00.000Z',
    tags: [
      tagById('settings-tag-storage', DEMO_SETTINGS_TAGS_JA),
      tagById('settings-tag-theme', DEMO_SETTINGS_TAGS_JA),
    ],
  },
  {
    id: 'settings-storage-isolation',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**重要：保存スペース分離仕様**\n\nLocal と外部 Storage（GitLab / S3）は保存領域が別々です。外部連携を解除して Local へ戻すと、元のブラウザ内データ（未編集時はサンプル）が表示されます。',
    color: 'red',
    is_pinned: true,
    created_at: '2026-11-18T09:30:00.000Z',
    updated_at: '2026-11-25T09:30:00.000Z',
    tags: [
      tagById('settings-tag-storage', DEMO_SETTINGS_TAGS_JA),
      tagById('settings-tag-backup', DEMO_SETTINGS_TAGS_JA),
    ],
  },
  {
    id: 'settings-gitlab-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-gitlab-2'],
    content:
      '**GitLab 連携 1/4：リポジトリ準備**\n\nGitLab にプロジェクトを用意します（公開閲覧するなら Public、自分専用なら Private）。対象ブランチ（例: `main`）を作成しておきます。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T10:00:00.000Z',
    updated_at: '2026-11-25T10:00:00.000Z',
    tags: [tagById('settings-tag-gitlab', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-gitlab-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-gitlab-3'],
    content:
      '**GitLab 連携 2/4：OAuth App 登録**\n\nGitLab の Preferences > Applications で新規登録します。Redirect URI に本アプリ URL（末尾 `/` 含む、デスクトップ版は `http://127.0.0.1:49371/callback`）を入れ、Confidential はオフ、Scopes は `api` を選択します。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T10:30:00.000Z',
    updated_at: '2026-11-25T10:10:00.000Z',
    tags: [tagById('settings-tag-gitlab', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-gitlab-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-gitlab-4'],
    content:
      '**GitLab 連携 3/4：Workspace 設定の入力**\n\nWorkspace 編集画面で Provider に GitLab を選択し、Base URL・Project ID・Branch・OAuth Client ID を入力します。保存後に Sign in with GitLab を実行します。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T11:00:00.000Z',
    updated_at: '2026-11-25T10:20:00.000Z',
    tags: [tagById('settings-tag-gitlab', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-gitlab-4',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**GitLab 連携 4/4：同期と公開閲覧**\n\n編集内容はブラウザに蓄積され、Sync ボタンで 1 コミット同期します。未ログインで Public リポジトリを開くと閲覧専用になり、Private 時はログイン案内が出ます。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T11:30:00.000Z',
    updated_at: '2026-11-25T10:30:00.000Z',
    tags: [
      tagById('settings-tag-gitlab', DEMO_SETTINGS_TAGS_JA),
      tagById('settings-tag-public', DEMO_SETTINGS_TAGS_JA),
    ],
  },
  {
    id: 'settings-s3-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-s3-2'],
    content:
      '**S3 互換 1/3：基本項目の入力**\n\nWorkspace 編集画面で S3 互換を選択し、Endpoint URL・Region・Bucket を入力します（保存パスは `<workspace_id>/notes.json` 固定）。R2 / MinIO 等では Path-Style URL をオンにします。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T09:00:00.000Z',
    updated_at: '2026-11-25T11:00:00.000Z',
    tags: [tagById('settings-tag-s3', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-s3-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-s3-3'],
    content:
      '**S3 互換 2/3：CORS とキー入力**\n\nバケット側で CORS（GET/PUT/DELETE/HEAD、x-amz-* 等、Expose-Headers: ETag）を許可します。編集時は最小権限の Access Key ID / Secret Access Key を入力します。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T09:30:00.000Z',
    updated_at: '2026-11-25T11:10:00.000Z',
    tags: [tagById('settings-tag-s3', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-s3-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-s3-autosync'],
    content:
      '**S3 互換 3/3：Public Read URL**\n\nR2.dev や CDN 経由で匿名閲覧させる場合は Public Read URL を設定します。キー未入力時はこの公開 URL を読み込み、キー入力時は編集用認証が優先されます。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('settings-tag-s3', DEMO_SETTINGS_TAGS_JA),
      tagById('settings-tag-public', DEMO_SETTINGS_TAGS_JA),
    ],
  },
  {
    id: 'settings-s3-autosync',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**S3 互換：定期自動同期**\n\n書き込み用キー設定時は自動同期が有効になり、編集停止から 5 秒後に未同期変更を自動 push します（30 秒周期でリモートを確認、Undo 待機中は抑止）。右上メニューから ON/OFF 可能です。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T10:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-s3', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-migration',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-export'],
    content:
      '**連携開始時のデータ移行**\n\nLocal から外部 Storage へ切り替えると、空のストアへは Local データをそのまま保存するか確認が出ます。既存データがある場合はリモート読み込み推奨（上書きも可）です。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-20T09:00:00.000Z',
    updated_at: '2026-11-25T12:00:00.000Z',
    tags: [
      tagById('settings-tag-backup', DEMO_SETTINGS_TAGS_JA),
      tagById('settings-tag-storage', DEMO_SETTINGS_TAGS_JA),
    ],
  },
  {
    id: 'settings-export',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-import'],
    content:
      '**Export（手元への切り離し）**\n\n右上メニューの Export から現在の Workspace を `.json.gz` 形式で書き出せます。Workspace 管理画面からは全 Workspace の `.json.gz` を一括順次エクスポートできます。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-20T09:30:00.000Z',
    updated_at: '2026-11-25T12:10:00.000Z',
    tags: [tagById('settings-tag-backup', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-import',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Import 時の反映先選択**\n\n`.json.gz` / `.json` の Import 実行時、外部連携中かつ認証済みなら「連携解除して Local へ復元」か「連携中の外部 Storage へ直接反映」のどちらかをダイアログで選べます。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-25T12:20:00.000Z',
    tags: [tagById('settings-tag-backup', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-theme',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Theme と Language 設定**\n\n右上メニューから Theme（System / Light / Dark、`Shift+T` キーでも切替）と Language（EN / JA）を切り替えられます。',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-21T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-theme', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-env-vars',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-env-vars-microblog', 'settings-env-vars-display'],
    content:
      '**公開配信用の環境変数設定**\n\n`VITE_STORAGE_MODE=remote`、`VITE_PUBLIC_WORKSPACE_ID`、`VITE_STORAGE_PROVIDER`（`gitlab` / `s3`）、`VITE_GITLAB_*` / `VITE_S3_*`、`VITE_ENABLE_WORKSPACES`、`VITE_ENABLE_SHARE_LINK` 等で公開設定を指定します。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T11:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-public', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-env-vars-microblog',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**マイクロブログ風公開の環境変数と上書き**\n\n`VITE_SHOW_NOTE_DATE=true`、`VITE_NOTE_DATE_FORMAT`、`VITE_FOCUS_NOTE_DATE_FORMAT`、`VITE_READONLY_SORT_BY` で全体既定を指定でき、Workspace 編集から個別上書きも可能です。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T11:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-public', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-env-vars-display',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**タイトル・言語の環境変数**\n\n`VITE_APP_TITLE` と `VITE_FAVICON_URL` でタブ表示を変更できます。`VITE_DEFAULT_LOCALE`（`en` / `ja`）は `localStorage` → 環境変数 → ブラウザ言語 → `en` の順で解決されます。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T11:45:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('settings-tag-public', DEMO_SETTINGS_TAGS_JA),
      tagById('settings-tag-theme', DEMO_SETTINGS_TAGS_JA),
    ],
  },
  {
    id: 'settings-notifications',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**通知・同期エラーの確認先**\n\n同期失敗・認証エラー・環境変数の不備などの通知は、右上メニューの `Notifications` から一覧確認・個別／一括消去できます。未解決の自動同期エラー等は復旧時に自動解除されます。',
    color: 'red',
    is_pinned: false,
    created_at: '2026-11-21T11:55:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-storage', DEMO_SETTINGS_TAGS_JA)],
  },
  {
    id: 'settings-workspaces',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**マルチ Workspace 管理**\n\n左上の Workspace 名から管理モーダルを開き、追加・名称変更・アイコン設定・日時表示や閲覧専用時ソート順の設定・削除を行えます。Local・外部連携の双方に対応しています。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T12:00:00.000Z',
    updated_at: '2026-11-25T13:40:00.000Z',
    tags: [tagById('settings-tag-ws', DEMO_SETTINGS_TAGS_JA)],
  },
]

const DEMO_SETTINGS_TAGS_EN: Tag[] = [
  { id: 'settings-tag-storage', user_id: LOCAL_USER_ID, name: 'Storage' },
  { id: 'settings-tag-gitlab', user_id: LOCAL_USER_ID, name: 'GitLab' },
  { id: 'settings-tag-s3', user_id: LOCAL_USER_ID, name: 'S3-compatible' },
  { id: 'settings-tag-public', user_id: LOCAL_USER_ID, name: 'Public' },
  { id: 'settings-tag-backup', user_id: LOCAL_USER_ID, name: 'Backup' },
  { id: 'settings-tag-theme', user_id: LOCAL_USER_ID, name: 'Theme' },
  { id: 'settings-tag-ws', user_id: LOCAL_USER_ID, name: 'Workspace' },
]

const DEMO_SETTINGS_NOTES_EN: Note[] = [
  {
    id: 'settings-local-default',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Default Storage (Local)**\n\nBy default, data is stored in browser Local Storage and IndexedDB. Use the top-right menu for Theme, Language, Export, and Import, and Workspace settings for storage.',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-18T09:00:00.000Z',
    updated_at: '2026-11-25T09:00:00.000Z',
    tags: [
      tagById('settings-tag-storage', DEMO_SETTINGS_TAGS_EN),
      tagById('settings-tag-theme', DEMO_SETTINGS_TAGS_EN),
    ],
  },
  {
    id: 'settings-storage-isolation',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Important: Isolated Storage Spaces**\n\nLocal and remote Storage (GitLab / S3) are completely separate. Switching back to Local restores your previous browser data (or initial samples if unedited).',
    color: 'red',
    is_pinned: true,
    created_at: '2026-11-18T09:30:00.000Z',
    updated_at: '2026-11-25T09:30:00.000Z',
    tags: [
      tagById('settings-tag-storage', DEMO_SETTINGS_TAGS_EN),
      tagById('settings-tag-backup', DEMO_SETTINGS_TAGS_EN),
    ],
  },
  {
    id: 'settings-gitlab-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-gitlab-2'],
    content:
      '**GitLab Sync 1/4: Prepare Repository**\n\nCreate a GitLab project (Public for anonymous viewing, Private for personal use) and ensure your target branch (e.g., `main`) exists.',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T10:00:00.000Z',
    updated_at: '2026-11-25T10:00:00.000Z',
    tags: [tagById('settings-tag-gitlab', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-gitlab-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-gitlab-3'],
    content:
      '**GitLab Sync 2/4: Register OAuth App**\n\nIn GitLab Preferences > Applications, add an app. Set Redirect URI to this app URL (with trailing `/`, or `http://127.0.0.1:49371/callback` for desktop), uncheck Confidential, and select the `api` scope.',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T10:30:00.000Z',
    updated_at: '2026-11-25T10:10:00.000Z',
    tags: [tagById('settings-tag-gitlab', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-gitlab-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-gitlab-4'],
    content:
      '**GitLab Sync 3/4: Configure Workspace**\n\nIn Workspace edit, pick GitLab as Provider and enter Base URL, Project ID, Branch, and OAuth Client ID. After saving, run Sign in with GitLab.',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T11:00:00.000Z',
    updated_at: '2026-11-25T10:20:00.000Z',
    tags: [tagById('settings-tag-gitlab', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-gitlab-4',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**GitLab Sync 4/4: Sync & Read-Only**\n\nEdits queue locally until you click Sync to commit them together. Opening a Public repo unauthenticated enters read-only mode; Private repos prompt login.',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T11:30:00.000Z',
    updated_at: '2026-11-25T10:30:00.000Z',
    tags: [
      tagById('settings-tag-gitlab', DEMO_SETTINGS_TAGS_EN),
      tagById('settings-tag-public', DEMO_SETTINGS_TAGS_EN),
    ],
  },
  {
    id: 'settings-s3-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-s3-2'],
    content:
      '**S3-Compatible 1/3: Basic Fields**\n\nSelect S3-compatible in Workspace edit and enter Endpoint URL, Region, and Bucket (path is fixed to `<workspace_id>/notes.json`). Enable Path-Style URL for R2/MinIO.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T09:00:00.000Z',
    updated_at: '2026-11-25T11:00:00.000Z',
    tags: [tagById('settings-tag-s3', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-s3-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-s3-3'],
    content:
      '**S3-Compatible 2/3: CORS & Keys**\n\nAllow CORS on the bucket (GET/PUT/DELETE/HEAD, x-amz-* headers, Expose-Headers: ETag). Enter least-privilege Access Key ID and Secret Access Key for editing.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T09:30:00.000Z',
    updated_at: '2026-11-25T11:10:00.000Z',
    tags: [tagById('settings-tag-s3', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-s3-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-s3-autosync'],
    content:
      '**S3-Compatible 3/3: Public Read URL**\n\nSet Public Read URL for anonymous read-only access via R2.dev or CDN. Without keys, the app reads from this URL; with keys, editing takes priority.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T10:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('settings-tag-s3', DEMO_SETTINGS_TAGS_EN),
      tagById('settings-tag-public', DEMO_SETTINGS_TAGS_EN),
    ],
  },
  {
    id: 'settings-s3-autosync',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**S3-Compatible: Auto-Sync**\n\nWith write credentials, auto-sync pushes pending changes 5s after edits pause (30s remote polling; paused during delete undo). Toggle it from the top-right menu.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T10:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-s3', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-migration',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-export'],
    content:
      '**Initial Sync & Migration**\n\nSwitching from Local to an empty remote store lets you upload local data. If remote data exists, loading it is recommended (overwrite is optional).',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-20T09:00:00.000Z',
    updated_at: '2026-11-25T12:00:00.000Z',
    tags: [
      tagById('settings-tag-backup', DEMO_SETTINGS_TAGS_EN),
      tagById('settings-tag-storage', DEMO_SETTINGS_TAGS_EN),
    ],
  },
  {
    id: 'settings-export',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-import'],
    content:
      '**Export (Detaching Data)**\n\nUse Export in the top-right menu to download the current Workspace as `.json.gz`. You can also export all Workspaces sequentially from the Workspace modal.',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-20T09:30:00.000Z',
    updated_at: '2026-11-25T12:10:00.000Z',
    tags: [tagById('settings-tag-backup', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-import',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Import Destination Choice**\n\nWhen importing `.json.gz` or `.json` while connected to remote storage, choose whether to disconnect and restore to Local or apply directly to the remote store.',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-25T12:20:00.000Z',
    tags: [tagById('settings-tag-backup', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-theme',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Theme & Language**\n\nSwitch Theme (System / Light / Dark, or press `Shift+T`) and Language (EN / JA) from the top-right settings menu.',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-21T09:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-theme', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-env-vars',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-env-vars-microblog', 'settings-env-vars-display'],
    content:
      '**Build-Time Env Vars**\n\nConfigure `VITE_STORAGE_MODE=remote`, `VITE_PUBLIC_WORKSPACE_ID`, `VITE_STORAGE_PROVIDER` (`gitlab` / `s3`), `VITE_GITLAB_*` / `VITE_S3_*`, `VITE_ENABLE_WORKSPACES`, and `VITE_ENABLE_SHARE_LINK` for public deployments.',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T11:00:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-public', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-env-vars-microblog',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Microblog Env Vars & Overrides**\n\nSet `VITE_SHOW_NOTE_DATE=true`, `VITE_NOTE_DATE_FORMAT`, `VITE_FOCUS_NOTE_DATE_FORMAT`, and `VITE_READONLY_SORT_BY` globally, or override them per Workspace.',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T11:30:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-public', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-env-vars-display',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Title & Locale Env Vars**\n\nCustomize the tab with `VITE_APP_TITLE` and `VITE_FAVICON_URL`. `VITE_DEFAULT_LOCALE` (`en` / `ja`) resolves in order: `localStorage` → env var → browser language → `en`.',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T11:45:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [
      tagById('settings-tag-public', DEMO_SETTINGS_TAGS_EN),
      tagById('settings-tag-theme', DEMO_SETTINGS_TAGS_EN),
    ],
  },
  {
    id: 'settings-notifications',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Notifications & Sync Errors**\n\nCheck sync failures, auth errors, and invalid env warnings in `Notifications` under the top-right menu. Dismiss individually or with `Clear all`; unresolved auto-sync errors clear automatically on recovery.',
    color: 'red',
    is_pinned: false,
    created_at: '2026-11-21T11:55:00.000Z',
    updated_at: '2026-12-22T09:00:00.000Z',
    tags: [tagById('settings-tag-storage', DEMO_SETTINGS_TAGS_EN)],
  },
  {
    id: 'settings-workspaces',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**Multi-Workspace Management**\n\nOpen Workspace from the top-left switcher to add, rename, set icons, configure date display or read-only sort, and delete Workspaces in Local or remote mode.',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T12:00:00.000Z',
    updated_at: '2026-11-25T13:40:00.000Z',
    tags: [tagById('settings-tag-ws', DEMO_SETTINGS_TAGS_EN)],
  },
]

// ============================================================================
// 3. マイクロブログ風ワークスペース (wslog)
// ============================================================================

const DEMO_LOG_TAGS_JA: Tag[] = [
  { id: 'log-tag-daily', user_id: LOCAL_USER_ID, name: '日常' },
  { id: 'log-tag-reading', user_id: LOCAL_USER_ID, name: '読書' },
  { id: 'log-tag-walk', user_id: LOCAL_USER_ID, name: '散歩' },
]

const DEMO_LOG_NOTES_JA: Note[] = [
  {
    id: 'log-note-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**この Workspace について**\n\nWorkspace 設定で作成日時表示を有効にし、閲覧専用時の標準ソートを作成日時（新しい順）に指定したマイクロブログ風のサンプル。',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-18T09:00:00.000Z',
    updated_at: '2026-11-18T09:00:00.000Z',
    tags: [],
  },
  {
    id: 'log-note-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '朝のうちに近所の公園を一周。空気が澄んでいて歩きやすかった。帰りに駅前のパン屋でバゲットを買って帰宅。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-19T08:15:00.000Z',
    updated_at: '2026-11-19T08:15:00.000Z',
    tags: [
      tagById('log-tag-daily', DEMO_LOG_TAGS_JA),
      tagById('log-tag-walk', DEMO_LOG_TAGS_JA),
    ],
  },
  {
    id: 'log-note-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['log-note-4'],
    content:
      '積んでいた技術書をようやく読み始めた。前半の設計パターンの章が簡潔でわかりやすく、要点だけ手元に抜き出しておく。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-20T18:30:00.000Z',
    updated_at: '2026-11-20T18:30:00.000Z',
    tags: [tagById('log-tag-reading', DEMO_LOG_TAGS_JA)],
  },
  {
    id: 'log-note-4',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '（続き）後半のテスト戦略の章も週末に読み切る予定。具体例が多い本は頭に入りやすくて助かる。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-20T18:45:00.000Z',
    updated_at: '2026-11-20T18:45:00.000Z',
    tags: [tagById('log-tag-reading', DEMO_LOG_TAGS_JA)],
  },
  {
    id: 'log-note-5',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '夜は深煎りのコーヒーを淹れて一息。明日は少し早起きして、部屋の机まわりを片付けよう。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-22T21:10:00.000Z',
    updated_at: '2026-11-22T21:10:00.000Z',
    tags: [tagById('log-tag-daily', DEMO_LOG_TAGS_JA)],
  },
]

const DEMO_LOG_TAGS_EN: Tag[] = [
  { id: 'log-tag-daily', user_id: LOCAL_USER_ID, name: 'Daily' },
  { id: 'log-tag-reading', user_id: LOCAL_USER_ID, name: 'Reading' },
  { id: 'log-tag-walk', user_id: LOCAL_USER_ID, name: 'Walk' },
]

const DEMO_LOG_NOTES_EN: Note[] = [
  {
    id: 'log-note-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**About This Workspace**\n\nA microblog-style example with Card date display enabled and read-only default sort set to created date (newest) in Workspace settings.',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-18T09:00:00.000Z',
    updated_at: '2026-11-18T09:00:00.000Z',
    tags: [],
  },
  {
    id: 'log-note-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      'Took a morning walk around the neighborhood park. Crisp air made it easy to keep a good pace, and I picked up a baguette from the bakery on the way home.',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-19T08:15:00.000Z',
    updated_at: '2026-11-19T08:15:00.000Z',
    tags: [
      tagById('log-tag-daily', DEMO_LOG_TAGS_EN),
      tagById('log-tag-walk', DEMO_LOG_TAGS_EN),
    ],
  },
  {
    id: 'log-note-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['log-note-4'],
    content:
      'Finally started reading the technical book on my shelf. The early design pattern chapters are concise and clear—jotting down the key takeaways here.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-20T18:30:00.000Z',
    updated_at: '2026-11-20T18:30:00.000Z',
    tags: [tagById('log-tag-reading', DEMO_LOG_TAGS_EN)],
  },
  {
    id: 'log-note-4',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '(Continued) Planning to finish the testing strategy chapters this weekend. Concrete examples make the concepts much easier to retain.',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-20T18:45:00.000Z',
    updated_at: '2026-11-20T18:45:00.000Z',
    tags: [tagById('log-tag-reading', DEMO_LOG_TAGS_EN)],
  },
  {
    id: 'log-note-5',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      'Brewed a dark roast coffee to unwind tonight. Going to wake up a little earlier tomorrow and tidy up my desk.',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-22T21:10:00.000Z',
    updated_at: '2026-11-22T21:10:00.000Z',
    tags: [tagById('log-tag-daily', DEMO_LOG_TAGS_EN)],
  },
]

const DEMO_SEED_BY_LOCALE: Record<Locale, Record<string, DemoSeedBundle>> = {
  ja: {
    wsguide: { tags: DEMO_GUIDE_TAGS_JA, notes: DEMO_GUIDE_NOTES_JA },
    wssettings: {
      tags: DEMO_SETTINGS_TAGS_JA,
      notes: DEMO_SETTINGS_NOTES_JA,
    },
    wslog: { tags: DEMO_LOG_TAGS_JA, notes: DEMO_LOG_NOTES_JA },
  },
  en: {
    wsguide: { tags: DEMO_GUIDE_TAGS_EN, notes: DEMO_GUIDE_NOTES_EN },
    wssettings: {
      tags: DEMO_SETTINGS_TAGS_EN,
      notes: DEMO_SETTINGS_NOTES_EN,
    },
    wslog: { tags: DEMO_LOG_TAGS_EN, notes: DEMO_LOG_NOTES_EN },
  },
}

/**
 * 指定されたワークスペース ID とロケールに対応するデモビルド用サンプルデータを返す。
 */
export function getDemoSeedData(
  workspaceId: string,
  locale: Locale = resolveRuntimeLocale(),
): DemoSeedBundle {
  const seed = DEMO_SEED_BY_LOCALE[locale][workspaceId]
  if (!seed) {
    return { tags: [], notes: [] }
  }
  return {
    tags: seed.tags.map((t) => ({ ...t })),
    notes: seed.notes.map((n) => ({
      ...n,
      next_note_ids: [...n.next_note_ids],
      tags: [...n.tags],
    })),
  }
}

/**
 * 指定されたロケールの全デモ用サンプルワークスペースシードデータを返す。
 */
export function getAllDemoSeedBundles(
  locale: Locale = resolveRuntimeLocale(),
): Record<string, DemoSeedBundle> {
  return DEMO_SEED_BY_LOCALE[locale]
}
