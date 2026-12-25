import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { legacyRedirect, type Page } from './pages'
import './styles.css'

const page = document.body.dataset.page as Page
const redirect = page === 'overview' ? legacyRedirect(location.pathname, location.hash, location.search) : null

if (redirect) location.replace(redirect)
else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App page={page} />
    </StrictMode>,
  )
}
