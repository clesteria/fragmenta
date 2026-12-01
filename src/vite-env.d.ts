/// <reference types="vite/client" />

declare const __APP_COMMIT_HASH__: string
declare const __APP_REPO_URL__: string

interface ImportMetaEnv {
  readonly VITE_APP_TITLE?: string
  readonly VITE_FAVICON_URL?: string
  readonly VITE_STORAGE_MODE?: string
  readonly VITE_STORAGE_PROVIDER?: string
  readonly VITE_GITLAB_URL?: string
  readonly VITE_GITLAB_PROJECT_ID?: string
  readonly VITE_GITLAB_BRANCH?: string
  readonly VITE_GITLAB_FILE_PATH?: string
  readonly VITE_GITLAB_CLIENT_ID?: string
  readonly VITE_S3_ENDPOINT?: string
  readonly VITE_S3_REGION?: string
  readonly VITE_S3_BUCKET?: string
  readonly VITE_S3_PREFIX?: string
  readonly VITE_S3_FORCE_PATH_STYLE?: string
  readonly VITE_S3_PUBLIC_URL?: string
  readonly VITE_WEBDAV_URL?: string
  readonly VITE_WEBDAV_ROOT?: string
  readonly VITE_WEBDAV_AUTH_TYPE?: string
  readonly VITE_SHOW_NOTE_DATE?: string
  readonly VITE_NOTE_DATE_FORMAT?: string
  readonly VITE_READONLY_SORT_BY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
