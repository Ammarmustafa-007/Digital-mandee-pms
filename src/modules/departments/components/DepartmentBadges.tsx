import type { Department } from '@/types/pms'
import { Badge } from '@/components/ui/badge'

/** Shows a person's departments (primary first). Collapses extras into "+N". */
export function DepartmentBadges({
  ids,
  deptMap,
  max = 2,
}: {
  ids: string[]
  deptMap: Map<string, Department>
  max?: number
}) {
  const depts = ids.map((id) => deptMap.get(id)).filter((d): d is Department => Boolean(d))
  if (depts.length === 0) return <span className="text-xs text-muted-foreground">—</span>

  const shown = depts.slice(0, max)
  const hidden = depts.slice(max)

  return (
    <div className="flex flex-wrap items-center gap-1">
      {shown.map((d) => (
        <Badge key={d.id} variant="outline" className="text-[11px]">
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: d.color }} />
          {d.name}
        </Badge>
      ))}
      {hidden.length > 0 && (
        <Badge
          variant="muted"
          className="text-[11px]"
          title={hidden.map((d) => d.name).join(', ')}
        >
          +{hidden.length}
        </Badge>
      )}
    </div>
  )
}
