import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { setWasmUrl } from '@lottiefiles/dotlottie-react'
import './index.css'
import App from './App.tsx'

setWasmUrl('/dotlottie-player.wasm')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
