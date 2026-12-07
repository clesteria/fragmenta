import { render } from 'solid-js/web'
import App from './App.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import './index.css'

render(
  () => (
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  ),
  document.getElementById('root')!,
)
