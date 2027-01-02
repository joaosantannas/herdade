import './polyfills'
import { applyTextScale } from './app/textScale'
import { applyTheme } from './app/theme'
import { installClickSounds } from './app/sound'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import './styles.css'
import './visual.css'
import './apple.css'
import './liquid.css'

applyTheme()
applyTextScale()
installClickSounds()
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
