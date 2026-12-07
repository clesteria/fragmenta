import { render } from 'solid-js/web'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'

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
