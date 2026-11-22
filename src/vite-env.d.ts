/// <reference types="vite/client" />

declare const __APP_COMMIT_HASH__: string
declare const __APP_BUILD_TIMESTAMP__: string

interface ImportMetaEnv {
  readonly VITE_APP_TITLE?: string
  readonly VITE_APP_SUBTITLE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
