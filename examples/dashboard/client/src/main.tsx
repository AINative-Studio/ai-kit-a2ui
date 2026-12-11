import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { A2UIRenderer } from '@ainative/ai-kit-a2ui'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <A2UIRenderer agentUrl="ws://localhost:8766" />
  </StrictMode>
)
