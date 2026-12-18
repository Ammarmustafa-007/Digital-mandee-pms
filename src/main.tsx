import { StrictMode } from 'react'
import { createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import './index.css'
import { routeTree } from './routeTree.gen'
import { applyThemeToDom, useUIStore } from './stores/uiStore'

void createRootRoute

// Apply persisted theme before initial paint
applyThemeToDom(useUIStore.getState().theme)

const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}

import { createRoot } from 'react-dom/client'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
