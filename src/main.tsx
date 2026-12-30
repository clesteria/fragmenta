import { render } from '@solidjs/web'
import App from './App.tsx'
import { setByosFetch } from './byos/httpTransport.ts'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { hydrateKvStore } from './storage/kvStore.ts'
import { isTauriRuntime } from './storage/runtime.ts'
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

if (isTauriRuntime()) {
  setByosFetch(tauriFetch)
  void hydrateKvStore().finally(mountApp)
} else {
  mountApp()
}
