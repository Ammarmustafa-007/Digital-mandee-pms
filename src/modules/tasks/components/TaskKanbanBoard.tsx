import * as React from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { useSortable, SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { motion, useReducedMotion } from 'motion/react'
import { useQueryClient } from '@tanstack/react-query'
import { CheckSquare, Plus } from 'lucide-react'
import type { Profile, Task, TaskStatus } from '@/types/pms'
import { useUIStore } from '@/stores/uiStore'
import { useAuth } from '@/modules/auth/AuthContext'
import { canCreateTask } from '@/lib/permissions'
import { taskKeys, useUpdateTaskStatus } from '@/modules/tasks/queries'
import { fetchTaskActivity, fetchTaskComments, fetchTaskPeople } from '@/modules/tasks/api'
import { UserAvatar } from '@/components/ui/avatar'
import { CelebrationBurst } from '@/components/motion/MotionPrimitives'
import { DueDateBadge, PriorityBadge, STATUS_META } from './TaskBadges'
import { cn } from '@/lib/utils'

const BOARD_COLUMNS: TaskStatus[] = ['todo', 'in_progress', 'in_review', 'done']

function TaskBoardCard({
  task,
  usersMap,
  isOverlay = false,
}: {
  task: Task
  usersMap: Map<string, Profile>
  isOverlay?: boolean
}) {
  const qc = useQueryClient()
  const openTaskDrawer = useUIStore((s) => s.openTaskDrawer)
  const prefersReduced = useReducedMotion()

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: task.id,
      data: { type: 'Task', task },
    })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const checklist = task.checklist_items ?? []
  const doneCount = checklist.filter((i) => i.is_done).length

  const prefetch = () => {
    void qc.prefetchQuery({
      queryKey: taskKeys.people(task.id),
      queryFn: () => fetchTaskPeople(task.id),
    })
    void qc.prefetchQuery({
      queryKey: taskKeys.comments(task.id),
      queryFn: () => fetchTaskComments(task.id),
    })
    void qc.prefetchQuery({
      queryKey: taskKeys.activity(task.id),
      queryFn: () => fetchTaskActivity(task.id),
    })
  }

  return (
    <motion.div
      ref={isOverlay ? undefined : setNodeRef}
      style={isOverlay ? undefined : style}
      layoutId={!isOverlay && !prefersReduced ? `task-card-${task.id}` : undefined}
      {...(isOverlay ? {} : attributes)}
      {...(isOverlay ? {} : listeners)}
      onMouseEnter={prefetch}
      onClick={() => {
        if (!isDragging) openTaskDrawer(task.id)
      }}
      className={cn(
        'group rounded-2xl border border-border/80 bg-card p-3.5 shadow-xs transition-shadow hover:shadow-md cursor-grab active:cursor-grabbing select-none',
        isDragging && 'opacity-35',
        isOverlay && 'rotate-[2deg] scale-[1.03] shadow-2xl border-[#F1582E]/50',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        {task.category ? (
          <span
            className="inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-semibold"
            style={{
              backgroundColor: `${task.category.color}18`,
              color: task.category.color,
            }}
          >
            {task.category.name}
          </span>
        ) : (
          <span />
        )}
        <PriorityBadge priority={task.priority} />
      </div>

      <h4 className="mt-2.5 line-clamp-2 text-sm font-semibold leading-snug text-foreground group-hover:text-primary transition-colors">
        {task.title}
      </h4>

      {checklist.length > 0 && (
        <div className="mt-2.5 space-y-1">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground tabular-nums">
            <span className="inline-flex items-center gap-1">
              <CheckSquare className="h-3 w-3" />
              Checklist
            </span>
            <span>
              {doneCount}/{checklist.length}
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-[#19A89D] transition-all duration-300"
              style={{
                width: `${Math.round((doneCount / checklist.length) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-border/50">
        <DueDateBadge dueAt={task.due_at} status={task.status} />

        <div className="flex -space-x-1.5">
          {(task.assignees ?? []).slice(0, 3).map((a) => {
            const person = usersMap.get(a.user_id)
            return (
              <UserAvatar
                key={a.user_id}
                name={person?.full_name ?? 'Member'}
                src={person?.avatar_url}
                className="h-6 w-6"
              />
            )
          })}
        </div>
      </div>
    </motion.div>
  )
}

function KanbanColumn({
  status,
  tasks,
  usersMap,
}: {
  status: TaskStatus
  tasks: Task[]
  usersMap: Map<string, Profile>
}) {
  const { profile } = useAuth()
  const openCreateTask = useUIStore((s) => s.openCreateTask)
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${status}`,
    data: { type: 'Column', status },
  })
  const meta = STATUS_META[status]
  const Icon = meta.icon

  return (
    <div
      ref={setNodeRef}
      className={cn(
        'flex min-h-[540px] flex-col rounded-2xl border border-border/80 bg-muted/35 p-3 transition-colors',
        isOver && 'border-[#19A89D] bg-[#19A89D]/8',
      )}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <Icon className="h-4 w-4" style={{ color: meta.color }} />
          <h3 className="font-display text-sm font-semibold">{meta.label}</h3>
          <span className="rounded-full bg-card px-2 py-0.5 text-[11px] font-semibold text-muted-foreground tabular-nums border border-border/60">
            {tasks.length}
          </span>
        </div>
        {canCreateTask(profile) && (
          <button
            type="button"
            onClick={() => openCreateTask(status)}
            className="rounded-lg p-1 text-muted-foreground hover:bg-card hover:text-foreground cursor-pointer"
            title={`Add task in ${meta.label}`}
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>

      <SortableContext
        items={tasks.map((t) => t.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="flex-1 space-y-2.5">
          {tasks.map((task) => (
            <TaskBoardCard key={task.id} task={task} usersMap={usersMap} />
          ))}
        </div>
      </SortableContext>
    </div>
  )
}

export function TaskKanbanBoard({
  tasks,
  usersMap,
}: {
  tasks: Task[]
  usersMap: Map<string, Profile>
}) {
  const updateStatus = useUpdateTaskStatus()
  const [activeTask, setActiveTask] = React.useState<Task | null>(null)
  const [celebrating, setCelebrating] = React.useState(false)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  )

  const tasksByStatus = React.useMemo(() => {
    const grouped: Record<TaskStatus, Task[]> = {
      todo: [],
      in_progress: [],
      in_review: [],
      done: [],
    }
    for (const task of tasks) {
      grouped[task.status].push(task)
    }
    return grouped
  }, [tasks])

  const handleDragStart = (event: DragStartEvent) => {
    const task = tasks.find((t) => t.id === event.active.id)
    setActiveTask(task ?? null)
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveTask(null)
    const { active, over } = event
    if (!over) return

    const draggedTask = tasks.find((t) => t.id === active.id)
    if (!draggedTask) return

    let targetStatus: TaskStatus | null = null
    const overId = String(over.id)
    if (overId.startsWith('column-')) {
      targetStatus = overId.replace('column-', '') as TaskStatus
    } else {
      const overTask = tasks.find((t) => t.id === overId)
      if (overTask) targetStatus = overTask.status
    }

    if (targetStatus && targetStatus !== draggedTask.status) {
      updateStatus.mutate(
        { taskId: draggedTask.id, status: targetStatus },
        {
          onSuccess: () => {
            if (targetStatus === 'done') {
              setCelebrating(true)
              window.setTimeout(() => setCelebrating(false), 850)
            }
          },
        },
      )
    }
  }

  return (
    <>
      <CelebrationBurst active={celebrating} />
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {BOARD_COLUMNS.map((status) => (
            <KanbanColumn
              key={status}
              status={status}
              tasks={tasksByStatus[status]}
              usersMap={usersMap}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? (
            <TaskBoardCard task={activeTask} usersMap={usersMap} isOverlay />
          ) : null}
        </DragOverlay>
      </DndContext>
    </>
  )
}
