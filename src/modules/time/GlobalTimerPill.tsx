import * as React from 'react'
import { Square } from 'lucide-react'
import { useTimerStore } from '@/stores/timerStore'
import { useStopTimer } from '@/modules/time/queries'
import { useUIStore } from '@/stores/uiStore'
import { formatElapsedSeconds } from '@/lib/utils'
import { PulseDot } from '@/components/motion/MotionPrimitives'
import { Button } from '@/components/ui/button'

export function GlobalTimerPill() {
  const { activeTimer, isSyncing } = useTimerStore()
  const openTaskDrawer = useUIStore((s) => s.openTaskDrawer)
  const stopMutation = useStopTimer()

  const [elapsedSec, setElapsedSec] = React.useState(0)

  React.useEffect(() => {
    if (!activeTimer) {
      setElapsedSec(0)
      return
    }
    const update = () => {
      const start = new Date(activeTimer.started_at).getTime()
      setElapsedSec(Math.max(0, Math.floor((Date.now() - start) / 1000)))
    }
    update()
    const id = window.setInterval(update, 1000)
    return () => window.clearInterval(id)
  }, [activeTimer])

  if (!activeTimer) return null

  return (
    <div className="flex items-center gap-2 rounded-full border border-[#F1582E]/35 bg-[#F1582E]/10 pl-3 pr-1.5 py-1 text-xs shadow-xs">
      <PulseDot />
      <button
        type="button"
        onClick={() => openTaskDrawer(activeTimer.task_id)}
        className="max-w-[140px] truncate font-medium text-foreground hover:text-primary cursor-pointer"
        title={activeTimer.task_title}
      >
        {activeTimer.task_title}
      </button>
      <span className="font-mono text-xs font-semibold text-[#F1582E] tabular-nums">
        {formatElapsedSeconds(elapsedSec)}
      </span>
      <Button
        type="button"
        variant="destructive"
        size="icon-sm"
        className="h-6 w-6 rounded-full"
        disabled={isSyncing || stopMutation.isPending}
        onClick={() => stopMutation.mutate({ timeLogId: activeTimer.id })}
        title="Stop active timer"
      >
        <Square className="h-3 w-3 fill-current" />
      </Button>
    </div>
  )
}
