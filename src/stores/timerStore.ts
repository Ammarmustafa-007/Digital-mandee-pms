import { create } from 'zustand'
import type { TimeLog } from '@/types/pms'

export interface ActiveTimerState {
  id: string
  task_id: string
  task_title: string
  user_id: string
  started_at: string
  note: string | null
}

interface TimerStoreState {
  activeTimer: ActiveTimerState | null
  isSyncing: boolean
  setActiveTimer: (timer: ActiveTimerState | null) => void
  hydrateFromTimeLog: (log: TimeLog | null, taskTitle?: string) => void
  setSyncing: (syncing: boolean) => void
  reset: () => void
}

export const useTimerStore = create<TimerStoreState>((set) => ({
  activeTimer: null,
  isSyncing: false,
  setActiveTimer: (activeTimer) => set({ activeTimer }),
  hydrateFromTimeLog: (log, taskTitle) => {
    if (!log || log.ended_at !== null) {
      set({ activeTimer: null })
      return
    }
    set({
      activeTimer: {
        id: log.id,
        task_id: log.task_id,
        task_title: taskTitle ?? log.task?.title ?? 'Active Task',
        user_id: log.user_id,
        started_at: log.started_at,
        note: log.note,
      },
    })
  },
  setSyncing: (isSyncing) => set({ isSyncing }),
  reset: () => set({ activeTimer: null, isSyncing: false }),
}))
