import type { Note, Tag } from '../types'
export { SAMPLE_WORKSPACES } from './sampleWorkspaces'

const LOCAL_USER_ID = 'local-user'

const tagById = (id: string, source: Tag[]): Tag => {
  const found = source.find((t) => t.id === id)
  if (!found) throw new Error(`Unknown sample tag: ${id}`)
  return found
}

// ============================================================================
// 1. 使い方・基本操作ワークスペース (ws-guide)
// ============================================================================

export const SAMPLE_TAGS: Tag[] = [
  { id: 'tag-concept', user_id: LOCAL_USER_ID, name: '基本概念' },
  { id: 'tag-filter', user_id: LOCAL_USER_ID, name: '絞り込み' },
  { id: 'tag-link', user_id: LOCAL_USER_ID, name: '連結' },
  { id: 'tag-edit', user_id: LOCAL_USER_ID, name: '編集・整理' },
  { id: 'tag-media', user_id: LOCAL_USER_ID, name: '画像' },
  { id: 'tag-settings', user_id: LOCAL_USER_ID, name: '設定案内' },
]

export const SAMPLE_NOTES: Note[] = [
  {
    id: 'guide-overview',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**fragmenta の基本概念**\n\nフォルダ階層を持たず、多対多のタグとカード連結で知識の断片を整理する。\n- 1枚の付箋は 200 文字以内で独立させる\n- タグや連結を辿って必要な文脈だけを引き出す',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-10T09:00:00.000Z',
    updated_at: '2026-11-22T09:00:00.000Z',
    tags: [tagById('tag-concept', SAMPLE_TAGS)],
  },
  {
    id: 'guide-settings-pointer',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**設定・連携マニュアルの案内**\n\nGitLab 外部保存（BYOS）、公開閲覧モード、バックアップ（ZIP / JSON）、カラーテーマ設定などの詳細は、左上のワークスペース切替から「設定詳細・連携」を参照。',
    color: 'purple',
    is_pinned: true,
    created_at: '2026-11-10T09:30:00.000Z',
    updated_at: '2026-11-22T09:10:00.000Z',
    tags: [tagById('tag-settings', SAMPLE_TAGS)],
  },
  {
    id: 'guide-facet-include',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-facet-exclude', 'guide-breadcrumb'],
    content:
      '**タグ・色・画像での絞り込み**\n\n左サイドバーのタグ、カラー、または「画像あり」をクリックすると、表示中の付箋に共起するタグだけが動的に残るファセット絞り込みが働く。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:00:00.000Z',
    updated_at: '2026-11-20T10:00:00.000Z',
    tags: [tagById('tag-filter', SAMPLE_TAGS)],
  },
  {
    id: 'guide-facet-exclude',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**除外絞り込みと未分類**\n\nタグ・カラー・画像あり・未分類を右クリックまたは長押しして「除外する」を選ぶと、該当条件を除いて表示できる。タグなしのメモは「未分類」から確認する。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T10:30:00.000Z',
    updated_at: '2026-11-20T10:30:00.000Z',
    tags: [tagById('tag-filter', SAMPLE_TAGS)],
  },
  {
    id: 'guide-breadcrumb',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**パンくずバーでの条件解除**\n\n適用中の含む・除外条件は上部のパンくずバーにチップとして並び、各チップをクリックして個別に解除できる（`x` で全解除）。上部の検索欄と併用して本文の絞り込みも可能。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-11T11:00:00.000Z',
    updated_at: '2026-11-20T11:00:00.000Z',
    tags: [tagById('tag-filter', SAMPLE_TAGS)],
  },
  {
    id: 'guide-tag-manage',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**タグの整理とピン留め**\n\nサイドバーの「タグを整理」を押すと画面下部に操作バーが現れ、複数タグの一括ピン留め・解除・削除ができる。ピン留めしたタグは上下ボタンで並び替え可能。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-12T09:00:00.000Z',
    updated_at: '2026-11-20T12:00:00.000Z',
    tags: [
      tagById('tag-edit', SAMPLE_TAGS),
      tagById('tag-filter', SAMPLE_TAGS),
    ],
  },
  {
    id: 'guide-chain-focus',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-chain-edit', 'guide-related'],
    content:
      '**連結（DAG）とフォーカスビュー**\n\n付箋を長押しすると（閲覧専用時はクリックで）上下の連結をワイヤー表示するフォーカスビューが開く。上下のカードをクリックすると、その付箋へフォーカスを移動して流れを辿れる。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-13T09:00:00.000Z',
    updated_at: '2026-11-21T09:00:00.000Z',
    tags: [
      tagById('tag-link', SAMPLE_TAGS),
      tagById('tag-concept', SAMPLE_TAGS),
    ],
  },
  {
    id: 'guide-chain-edit',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**連結の作成と 200 文字制限**\n\n編集画面や単体選択時の右下ボタン「連結先作成」、既存リンク追加で連結を広げられる。200 文字超過分は末尾が切り捨てられるため、長い内容は次の付箋へ分割して繋ぐ。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-13T10:00:00.000Z',
    updated_at: '2026-11-21T10:00:00.000Z',
    tags: [tagById('tag-link', SAMPLE_TAGS), tagById('tag-edit', SAMPLE_TAGS)],
  },
  {
    id: 'guide-related',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**関連の探索**\n\nフォーカスビュー下部の「関連」バーをクリックすると、共通タグを持つ別付箋が一覧表示され、直接リンクしていない関連知識も見つけられる。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-13T11:00:00.000Z',
    updated_at: '2026-11-21T11:00:00.000Z',
    tags: [
      tagById('tag-link', SAMPLE_TAGS),
      tagById('tag-filter', SAMPLE_TAGS),
    ],
  },
  {
    id: 'guide-image',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**画像の添付とプレビュー**\n\n編集画面で画像のファイル選択・貼り付け・ドラッグ＆ドロップが可能。長辺最大 1200px の WebP に自動変換・軽量化され、カード上の画像クリックで拡大表示できる。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-14T10:00:00.000Z',
    updated_at: '2026-11-21T12:00:00.000Z',
    tags: [tagById('tag-media', SAMPLE_TAGS), tagById('tag-edit', SAMPLE_TAGS)],
  },
  {
    id: 'guide-bulk-sort',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**並び替えと一括編集**\n\nピン留め済み・通常の各セクション右上から「手動並び替え」が可能。付箋をクリックして選択すると、右下ボタン群から編集・単体操作や、複数選択時の一括タグ編集・色変更・ピン留め・削除を行える。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-15T10:00:00.000Z',
    updated_at: '2026-11-21T13:00:00.000Z',
    tags: [tagById('tag-edit', SAMPLE_TAGS)],
  },
  {
    id: 'guide-untagged',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**未分類メモの例（タグなし）**\n\n思いつきや一時リンクはタグを付けずに置いておき、あとから左サイドバーの「未分類」や一括編集を使ってまとめてタグ付け・整理できる。',
    color: 'red',
    is_pinned: false,
    created_at: '2026-11-16T20:00:00.000Z',
    updated_at: '2026-11-21T14:00:00.000Z',
    tags: [],
  },
  {
    id: 'guide-deck',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-deck-compose'],
    content:
      '**デッキ（検索条件の保存）**\n\nサイドバーの絞り込みや検索条件を「デッキ」として保存し、ワンクリックで呼び出せる。メニューから除外指定や並び替え・編集も可能。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-16T21:00:00.000Z',
    updated_at: '2026-11-25T10:00:00.000Z',
    tags: [tagById('tag-filter', SAMPLE_TAGS)],
  },
  {
    id: 'guide-deck-compose',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**デッキの組み合わせ**\n\nデッキ編集画面では、タグや色に加えて「他のデッキ」を含める／除外する条件も設定できる。循環参照になる組み合わせは自動で防止される。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-16T21:30:00.000Z',
    updated_at: '2026-11-25T10:10:00.000Z',
    tags: [tagById('tag-filter', SAMPLE_TAGS)],
  },
  {
    id: 'guide-shortcuts',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['guide-shortcuts-modal'],
    content:
      '**キーボードショートカット（一覧画面）**\n\n入力欄外では以下のキーで操作できる。\n- `↑↓←→`: 移動 / `Enter`: 集中 / `z`: 選択\n- `1〜5`: 選択中アクション（FAB）\n- `n`: 新規 / `e`: 編集 / `c`: 束ね / `l`: 配置 / `t`: テーマ\n- `/`: 検索 / `b`: サイドバー / `?`: 一覧',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-16T22:00:00.000Z',
    updated_at: '2026-11-25T11:00:00.000Z',
    tags: [tagById('tag-edit', SAMPLE_TAGS)],
  },
  {
    id: 'guide-shortcuts-modal',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**ショートカット（確定・キャンセル）**\n\nモーダルや検索入力では次のキーが使える。\n- `Cmd/Ctrl + A`: 一覧表示中の付箋をすべて選択\n- `Cmd/Ctrl + Enter`: フォームモーダルの作成・保存を確定\n- `Escape`: モーダル・メニュー・選択をキャンセル、または検索入力をクリア\n- `x`: 絞り込みをすべて解除',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-16T22:10:00.000Z',
    updated_at: '2026-11-25T11:10:00.000Z',
    tags: [tagById('tag-edit', SAMPLE_TAGS)],
  },
]

// ============================================================================
// 2. 設定詳細・連携ワークスペース (ws-settings)
// ============================================================================

export const SAMPLE_SETTINGS_TAGS: Tag[] = [
  { id: 'settings-tag-storage', user_id: LOCAL_USER_ID, name: '保存先・分離' },
  { id: 'settings-tag-gitlab', user_id: LOCAL_USER_ID, name: 'GitLab連携' },
  { id: 'settings-tag-s3', user_id: LOCAL_USER_ID, name: 'S3互換' },
  { id: 'settings-tag-public', user_id: LOCAL_USER_ID, name: '公開閲覧' },
  { id: 'settings-tag-backup', user_id: LOCAL_USER_ID, name: 'データ移行' },
  { id: 'settings-tag-theme', user_id: LOCAL_USER_ID, name: 'テーマ' },
  { id: 'settings-tag-ws', user_id: LOCAL_USER_ID, name: 'ワークスペース' },
]

export const SAMPLE_SETTINGS_NOTES: Note[] = [
  {
    id: 'settings-overview',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**設定・運用の詳細マニュアル**\n\n右上メニューからテーマ・エクスポート／インポート・保存先設定を管理できる。保存先・外部連携の変更は、編集時のみ右上チェックで確定する。',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-18T09:00:00.000Z',
    updated_at: '2026-11-25T09:00:00.000Z',
    tags: [
      tagById('settings-tag-storage', SAMPLE_SETTINGS_TAGS),
      tagById('settings-tag-theme', SAMPLE_SETTINGS_TAGS),
    ],
  },
  {
    id: 'settings-storage-isolation',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**重要：保存スペース分離仕様**\n\n「ローカル」と外部ストレージ（GitLab / S3 互換）は保存領域が別々。外部連携を解除してローカルへ戻すと、元のブラウザ内データ（未編集時はサンプル）が表示される。',
    color: 'red',
    is_pinned: true,
    created_at: '2026-11-18T09:30:00.000Z',
    updated_at: '2026-11-25T09:30:00.000Z',
    tags: [
      tagById('settings-tag-storage', SAMPLE_SETTINGS_TAGS),
      tagById('settings-tag-backup', SAMPLE_SETTINGS_TAGS),
    ],
  },
  {
    id: 'settings-gitlab-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-gitlab-2'],
    content:
      '**GitLab連携 1/4：リポジトリ準備（推奨）**\n\nGitLab にプロジェクトを用意する（公開閲覧するなら Public、自分専用なら Private）。対象ブランチ（例: main）がある状態にしておく。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T10:00:00.000Z',
    updated_at: '2026-11-25T10:00:00.000Z',
    tags: [tagById('settings-tag-gitlab', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-gitlab-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-gitlab-3'],
    content:
      '**GitLab連携 2/4：OAuth App 登録**\n\nPreferences > Applications でアプリ追加。Redirect URI に本アプリ URL（末尾 / 含む）を入れ、Confidential は必ずオフ、Scopes は api を許可。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T10:30:00.000Z',
    updated_at: '2026-11-25T10:10:00.000Z',
    tags: [tagById('settings-tag-gitlab', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-gitlab-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-gitlab-4'],
    content:
      '**GitLab連携 3/4：fragmenta 側設定**\n\n右上メニューの歯車アイコンから「保存先・外部連携」を開き、保存先で「GitLab」を選択。URL・Project ID・ブランチ・Client ID を入力して保存後、「GitLab でログイン」を実行。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T11:00:00.000Z',
    updated_at: '2026-11-25T10:20:00.000Z',
    tags: [tagById('settings-tag-gitlab', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-gitlab-4',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**GitLab連携 4/4：同期と公開閲覧**\n\n変更はローカルに蓄積し、更新ボタン（同期）で 1 コミット同期。未ログインで Public リポジトリを開くと閲覧専用になる（Private 時はログイン案内を表示）。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-18T11:30:00.000Z',
    updated_at: '2026-11-25T10:30:00.000Z',
    tags: [
      tagById('settings-tag-gitlab', SAMPLE_SETTINGS_TAGS),
      tagById('settings-tag-public', SAMPLE_SETTINGS_TAGS),
    ],
  },
  {
    id: 'settings-s3-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-s3-2'],
    content:
      '**S3互換 1/3：基本設定**\n\n保存先で「S3 互換」を選び、Endpoint URL・Region・Bucket 名・任意プレフィックスを入力。R2 / MinIO 等では Path-Style URL をオンにする。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T09:00:00.000Z',
    updated_at: '2026-11-25T11:00:00.000Z',
    tags: [tagById('settings-tag-s3', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-s3-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-s3-3'],
    content:
      '**S3互換 2/3：CORS とキー設定**\n\nバケット側で CORS（GET/PUT/DELETE/HEAD、x-amz-* 等、Expose-Headers: ETag）を許可。編集時は対象バケット限定の最小権限キーを入力する。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T09:30:00.000Z',
    updated_at: '2026-11-25T11:10:00.000Z',
    tags: [tagById('settings-tag-s3', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-s3-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**S3互換 3/3：公開閲覧用 URL（任意）**\n\nR2.dev や CDN 経由で匿名閲覧させる場合は「公開閲覧用 URL」を設定。キー未入力時はバケット名なしの公開 URL を読み、キー入力時は編集が優先される。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T10:00:00.000Z',
    updated_at: '2026-11-25T11:20:00.000Z',
    tags: [
      tagById('settings-tag-s3', SAMPLE_SETTINGS_TAGS),
      tagById('settings-tag-public', SAMPLE_SETTINGS_TAGS),
    ],
  },
  {
    id: 'settings-migration',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-export'],
    content:
      '**連携開始時のローカルデータ移行**\n\nローカルから外部連携へ切り替えると、空のストアへはローカルデータをそのまま保存するか確認が出る。既存データがある場合は読み込み推奨（上書き選択も可）。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-20T09:00:00.000Z',
    updated_at: '2026-11-25T12:00:00.000Z',
    tags: [
      tagById('settings-tag-backup', SAMPLE_SETTINGS_TAGS),
      tagById('settings-tag-storage', SAMPLE_SETTINGS_TAGS),
    ],
  },
  {
    id: 'settings-export',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-import'],
    content:
      '**エクスポート（手元への切り離し）**\n\n右上メニューのエクスポートから「ZIP（完全バックアップ）」または「JSON（ワークスペース）」を書き出せる。外部データを手元へ切り離す際もまずこれを使う。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-20T09:30:00.000Z',
    updated_at: '2026-11-25T12:10:00.000Z',
    tags: [tagById('settings-tag-backup', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-import',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**インポート時の反映先選択**\n\nJSON / ZIP インポート時、外部連携中かつ認証済みなら「連携解除してローカルへ復元」か「連携中の外部データストアへ直接反映」のどちらかを指定できる。',
    color: 'blue',
    is_pinned: false,
    created_at: '2026-11-20T10:00:00.000Z',
    updated_at: '2026-11-25T12:20:00.000Z',
    tags: [tagById('settings-tag-backup', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-theme',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**カラーテーマ設定**\n\n画面右上のメニューから システム（OS 連動） / ライト（One Light） / ダーク（One Dark Pro）を切り替え可能（`t` キーでも切替可）。',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-21T09:00:00.000Z',
    updated_at: '2026-11-25T13:00:00.000Z',
    tags: [tagById('settings-tag-theme', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-env-vars',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['settings-env-vars-microblog'],
    content:
      '**公開配信用の環境変数設定**\n\n`VITE_STORAGE_MODE=remote`、`VITE_STORAGE_PROVIDER`（`gitlab` / `s3`）および `VITE_GITLAB_*` / `VITE_S3_*` を指定すると初期接続先を固定できる。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T11:00:00.000Z',
    updated_at: '2026-11-25T13:30:00.000Z',
    tags: [tagById('settings-tag-public', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-env-vars-microblog',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**マイクロブログ風公開の環境変数と上書き**\n\n`VITE_SHOW_NOTE_DATE=true`、`VITE_NOTE_DATE_FORMAT`、`VITE_READONLY_SORT_BY=created_at_desc` で全体既定を指定でき、ワークスペース編集画面から個別上書きも可能。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T11:30:00.000Z',
    updated_at: '2026-11-25T13:35:00.000Z',
    tags: [tagById('settings-tag-public', SAMPLE_SETTINGS_TAGS)],
  },
  {
    id: 'settings-workspaces',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**マルチワークスペース管理**\n\n左上のワークスペース名から管理モーダルを開き、追加・名称変更・アイコン設定・日時表示や閲覧専用時ソート順の設定・削除が行える。ローカル・外部連携の双方に対応。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T12:00:00.000Z',
    updated_at: '2026-11-25T13:40:00.000Z',
    tags: [tagById('settings-tag-ws', SAMPLE_SETTINGS_TAGS)],
  },
]

// ============================================================================
// 3. 具体的なナレッジサンプルワークスペース (ws-dev)
// ============================================================================

export const SAMPLE_DEV_TAGS: Tag[] = [
  { id: 'dev-tag-api', user_id: LOCAL_USER_ID, name: 'API設計' },
  { id: 'dev-tag-db', user_id: LOCAL_USER_ID, name: 'DB' },
  { id: 'dev-tag-cli', user_id: LOCAL_USER_ID, name: 'CLI' },
  { id: 'dev-tag-ops', user_id: LOCAL_USER_ID, name: '運用' },
  { id: 'dev-tag-todo', user_id: LOCAL_USER_ID, name: 'TODO' },
]

export const SAMPLE_DEV_NOTES: Note[] = [
  {
    id: 'dev-note-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['dev-note-2', 'dev-note-3'],
    content:
      '**レート制限の方針**\n\n公開エンドポイントはトークンバケット方式で `100 req/min` に制限する。超過時は `429` と `Retry-After` ヘッダを返す。',
    color: 'blue',
    is_pinned: true,
    created_at: '2026-11-18T09:00:00.000Z',
    updated_at: '2026-11-22T10:00:00.000Z',
    tags: [tagById('dev-tag-api', SAMPLE_DEV_TAGS)],
  },
  {
    id: 'dev-note-2',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**エラーレスポンス統一**\n\n全エンドポイントで `{ code, message, requestId }` 形式に揃える。内部スタックトレースは本番環境で返却しない。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-18T11:30:00.000Z',
    updated_at: '2026-11-21T14:00:00.000Z',
    tags: [
      tagById('dev-tag-api', SAMPLE_DEV_TAGS),
      tagById('dev-tag-ops', SAMPLE_DEV_TAGS),
    ],
  },
  {
    id: 'dev-note-3',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['dev-note-4'],
    content:
      '**冪等性キーの導入**\n\n注文確定 `POST /orders` には `Idempotency-Key` ヘッダを必須化し、24時間以内の再送時は同一結果を返す。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-19T08:15:00.000Z',
    updated_at: '2026-11-22T09:20:00.000Z',
    tags: [
      tagById('dev-tag-api', SAMPLE_DEV_TAGS),
      tagById('dev-tag-todo', SAMPLE_DEV_TAGS),
    ],
  },
  {
    id: 'dev-note-4',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**冪等性テーブルのクリーンアップ**\n\n有効期限切れのキーを毎日 03:00 のバッチで削除する。レコード増加に備えてパーティション分割も検討。',
    color: 'amber',
    is_pinned: false,
    created_at: '2026-11-19T10:00:00.000Z',
    updated_at: '2026-11-22T09:30:00.000Z',
    tags: [
      tagById('dev-tag-db', SAMPLE_DEV_TAGS),
      tagById('dev-tag-todo', SAMPLE_DEV_TAGS),
    ],
  },
  {
    id: 'dev-note-5',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**複合インデックスの順序**\n\n検索条件は `tenant_id` の後に `created_at DESC` を並べる。カーソルページネーションで `OFFSET` を排除する。',
    color: 'purple',
    is_pinned: false,
    created_at: '2026-11-20T07:45:00.000Z',
    updated_at: '2026-11-20T16:10:00.000Z',
    tags: [tagById('dev-tag-db', SAMPLE_DEV_TAGS)],
  },
  {
    id: 'dev-note-6',
    user_id: LOCAL_USER_ID,
    next_note_ids: ['dev-note-7'],
    content:
      '**設定ファイルの探索順**\n\nCLI はカレントディレクトリの `.toolrc.toml` を最優先し、未配置時は `~/.config/tool/config.toml` を読み込む。',
    color: 'default',
    is_pinned: false,
    created_at: '2026-11-21T06:30:00.000Z',
    updated_at: '2026-11-21T12:00:00.000Z',
    tags: [tagById('dev-tag-cli', SAMPLE_DEV_TAGS)],
  },
  {
    id: 'dev-note-7',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**終了コードの規約**\n\n正常 `0`、引数不正 `2`、通信エラー `10` に固定し、CI パイプライン側でリトライ可否を自動判定できるようにする。',
    color: 'green',
    is_pinned: false,
    created_at: '2026-11-21T13:00:00.000Z',
    updated_at: '2026-11-22T08:40:00.000Z',
    tags: [
      tagById('dev-tag-cli', SAMPLE_DEV_TAGS),
      tagById('dev-tag-ops', SAMPLE_DEV_TAGS),
    ],
  },
  {
    id: 'dev-note-8',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**来週のスプリント確認事項**\n\nステージング環境の証明書更新手順をドキュメント化して、オンコール担当へ共有しておく。',
    color: 'red',
    is_pinned: false,
    created_at: '2026-11-22T08:00:00.000Z',
    updated_at: '2026-11-22T11:15:00.000Z',
    tags: [],
  },
]

// ============================================================================
// 4. マイクロブログ風ワークスペース (ws-log)
// ============================================================================

export const SAMPLE_LOG_TAGS: Tag[] = [
  { id: 'log-tag-daily', user_id: LOCAL_USER_ID, name: '日常' },
  { id: 'log-tag-reading', user_id: LOCAL_USER_ID, name: '読書' },
  { id: 'log-tag-walk', user_id: LOCAL_USER_ID, name: '散歩' },
]

export const SAMPLE_LOG_NOTES: Note[] = [
  {
    id: 'log-note-1',
    user_id: LOCAL_USER_ID,
    next_note_ids: [],
    content:
      '**このワークスペースについて**\n\nワークスペース設定で作成日時表示を有効にし、閲覧専用時の標準ソートを作成日時（新しい順）に指定したマイクロブログ風のサンプル。',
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
      tagById('log-tag-daily', SAMPLE_LOG_TAGS),
      tagById('log-tag-walk', SAMPLE_LOG_TAGS),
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
    tags: [tagById('log-tag-reading', SAMPLE_LOG_TAGS)],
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
    tags: [tagById('log-tag-reading', SAMPLE_LOG_TAGS)],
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
    tags: [tagById('log-tag-daily', SAMPLE_LOG_TAGS)],
  },
]
