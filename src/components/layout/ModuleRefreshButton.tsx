import * as React from 'react'
import { useIsFetching, useQueryClient } from '@tanstack/react-query'
import { RefreshCw } from 'lucide-react'
import { cn, timeAgoShort } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/primitives'

interface ModuleRefreshButtonProps {
  queryKeys: readonly (readonly unknown[])[]
  label?: string
  lastUpdatedAt?: number
  className?: string
}

export function ModuleRefreshButton({
  queryKeys,
  label = 'Refresh',
  lastUpdatedAt,
  className,
}: ModuleRefreshButtonProps) {
  const qc = useQueryClient()
  const fetchingCount = useIsFetching({
    predicate: (query) =>
      queryKeys.some(
        (prefix) =>
          prefix.length <= query.queryKey.length &&
          prefix.every((part, idx) => query.queryKey[idx] === part),
      ),
  })
  const isRefreshing = fetchingCount > 0

  const [tick, setTick] = React.useState(0)
  React.useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 30_000)
    return () => window.clearInterval(id)
  }, [])

  // Derive freshest timestamp across matching queries
  const latestUpdated = React.useMemo(() => {
    void tick
    if (lastUpdatedAt) return lastUpdatedAt
    let maxTs = 0
    for (const prefix of queryKeys) {
      const matches = qc.getQueryCache().findAll({ queryKey: prefix })
      for (const q of matches) {
        if (q.state.dataUpdatedAt > maxTs) {
          maxTs = q.state.dataUpdatedAt
        }
      }
    }
    return maxTs || undefined
  }, [qc, queryKeys, lastUpdatedAt, isRefreshing, tick])

  const handleRefresh = React.useCallback(() => {
    for (const key of queryKeys) {
      void qc.invalidateQueries({ queryKey: key })
    }
  }, [qc, queryKeys])

  // Keyboard shortcut: R (when not typing in an input)
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      const editable = (e.target as HTMLElement | null)?.isContentEditable
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || editable) return
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        handleRefresh()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleRefresh])

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      {latestUpdated && (
        <span className="hidden text-[11px] text-muted-foreground sm:inline">
          Updated {timeAgoShort(latestUpdated)}
        </span>
      )}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            className="gap-1.5 rounded-xl"
          >
            <RefreshCw
              className={cn(
                'h-3.5 w-3.5 transition-transform',
                isRefreshing && 'animate-spin text-primary',
              )}
            />
            <span>{label}</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>Refresh this view (Shortcut: R)</TooltipContent>
      </Tooltip>
    </div>
  )
}
