// IMPORTANT: devmock must be imported FIRST — it self-installs window.api
// before any other module (like store.ts) can capture the reference.
import './devmock'
import './assets/main.css'

import { createRoot } from 'react-dom/client'
import App from './App'
import ErrorBoundary from './components/ErrorBoundary'

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
)
