import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type ThemeMode = 'light' | 'dark'

interface UIState {
  theme: ThemeMode
  sidebarCollapsed: boolean
  commandOpen: boolean
  activeTaskId: string | null
  createTaskOpen: boolean
  defaultCreateStatus: 'todo' | 'in_progress' | 'in_review' | 'done'
  setTheme: (theme: ThemeMode) => void
  toggleTheme: () => void
  toggleSidebar: () => void
  setSidebarCollapsed: (collapsed: boolean) => void
  setCommandOpen: (open: boolean) => void
  openTaskDrawer: (taskId: string) => void
  closeTaskDrawer: () => void
  openCreateTask: (status?: 'todo' | 'in_progress' | 'in_review' | 'done') => void
  closeCreateTask: () => void
}

export function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      theme: 'light',
      sidebarCollapsed: false,
      commandOpen: false,
      activeTaskId: null,
      createTaskOpen: false,
      defaultCreateStatus: 'todo',
      setTheme: (theme) => {
        applyThemeToDom(theme)
        set({ theme })
      },
      toggleTheme: () => {
        const next = get().theme === 'dark' ? 'light' : 'dark'
        applyThemeToDom(next)
        set({ theme: next })
      },
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      setCommandOpen: (commandOpen) => set({ commandOpen }),
      openTaskDrawer: (activeTaskId) => set({ activeTaskId }),
      closeTaskDrawer: () => set({ activeTaskId: null }),
      openCreateTask: (defaultCreateStatus = 'todo') =>
        set({ createTaskOpen: true, defaultCreateStatus }),
      closeCreateTask: () => set({ createTaskOpen: false }),
    }),
    {
      name: 'digital-mandee-ui',
      partialize: (state) => ({
        theme: state.theme,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.theme) {
          applyThemeToDom(state.theme)
        }
      },
    },
  ),
)
