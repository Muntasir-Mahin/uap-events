import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/schibsted-grotesk'
import '@fontsource/gloock/latin-400.css'
import '@fontsource/poppins/latin-600.css' // the site name in the menu
import '@fontsource/unbounded/latin-700.css'
import '@fontsource/abril-fatface/latin-400.css'
import '@fontsource/caprasimo/latin-400.css'
import '@fontsource/bowlby-one/latin-400.css'
import './styles.css'
import App from './App'

createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>)
