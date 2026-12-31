import { render } from '@solidjs/web'
import App from './App.tsx'
import { setByosFetch } from './byos/httpTransport.ts'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { hydrateKvStore } from './storage/kvStore.ts'
import { applyStoredDisplayFontSettings } from './storage/tauriDisplayFonts.ts'
import { tauriFetch } from './storage/tauriHttp.ts'

function mountApp() {
  const rootEl = document.getElementById('root')!
  // index.html の初期 App Shell スケルトンをクリアしてからマウントする
  rootEl.replaceChildren()

  render(
    () => (
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    ),
    rootEl,
  )
}

if (import.meta.env.VITE_TAURI === 'true') {
  setByosFetch(tauriFetch)
  void hydrateKvStore().finally(() => {
    try {
      applyStoredDisplayFontSettings()
    } catch {
      // フォント適用失敗時もアプリの起動を阻害しない
    }
    mountApp()
  })
} else {
  mountApp()
}
