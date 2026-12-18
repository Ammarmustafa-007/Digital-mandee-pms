import * as React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { format } from 'date-fns'
import {
  Activity as ActivityIcon,
  Clock,
  MessageSquare,
  Play,
  Plus,
  Send,
  Square,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react'
import { useAuth } from '@/modules/auth/AuthContext'
import { useUIStore } from '@/stores/uiStore'
import { useTimerStore } from '@/stores/timerStore'
import {
  useAddChecklistItem,
  useAddTaskAssignee,
  useAddTaskComment,
  useDeleteChecklistItem,
  useDeleteTask,
  useRemoveTaskAssignee,
  useTaskActivity,
  useTaskComments,
  useTaskDetail,
  useTaskPeople,
  useToggleChecklistItem,
  useUpdateTask,
  useUpdateTaskStatus,
} from '@/modules/tasks/queries'
import { useAssignableUsers } from '@/modules/users/queries'
import {
  useStartTimer,
  useStopTimer,
  useTaskTimeSummary,
} from '@/modules/time/queries'
import { canDeleteTask, canManageTask, ROLE_LABELS } from '@/lib/permissions'
import { formatMinutes, isOverdue, timeAgoShort } from '@/lib/utils'
import type { Profile, TaskPriority, TaskStatus } from '@/types/pms'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { UserAvatar } from '@/components/ui/avatar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AnimatedCheckmark,
  CelebrationBurst,
  PulseDot,
} from '@/components/motion/MotionPrimitives'
import { DueDateBadge, PriorityBadge, STATUS_META } from './TaskBadges'
import { Skeleton } from '@/components/ui/primitives'

function formatActivityText(action: string, meta: Record<string, unknown>): string {
  switch (action) {
    case 'task_created':
      return 'created this task'
    case 'status_changed':
      return `moved status from ${String(meta.from ?? '?')} to ${String(meta.to ?? '?')}`
    case 'priority_changed':
      return `changed priority from ${String(meta.from ?? '?')} to ${String(meta.to ?? '?')}`
    case 'due_date_changed':
      return 'updated the due date'
    case 'owner_changed':
      return 'reassigned task ownership'
    case 'assignee_added':
      return 'assigned a team member'
    case 'assignee_removed':
      return 'removed an assignee'
    case 'checklist_added':
      return `added checklist item "${String(meta.text ?? '')}"`
    case 'checklist_toggled':
      return `${meta.is_done ? 'completed' : 'reopened'} "${String(meta.text ?? '')}"`
    case 'comment_added':
      return 'commented on this task'
    case 'time_logged':
      return `logged ${Math.round(Number(meta.duration_minutes ?? 0))}m`
    default:
      return action.replace(/_/g, ' ')
  }
}

export function TaskDetailDrawer() {
  const { profile } = useAuth()
  const { activeTaskId, closeTaskDrawer } = useUIStore()
  const { activeTimer } = useTimerStore()
  const prefersReduced = useReducedMotion()

  const { data: task, isLoading } = useTaskDetail(activeTaskId)
  const { data: people = [] } = useTaskPeople(activeTaskId)
  const { data: comments = [] } = useTaskComments(activeTaskId)
  const { data: activity = [] } = useTaskActivity(activeTaskId)
  const { data: timeSummary = [] } = useTaskTimeSummary(activeTaskId)
  const { data: assignableUsers = [] } = useAssignableUsers()

  const updateStatus = useUpdateTaskStatus()
  const updateTask = useUpdateTask()
  const deleteTask = useDeleteTask()
  const toggleChecklist = useToggleChecklistItem()
  const addChecklist = useAddChecklistItem()
  const deleteChecklist = useDeleteChecklistItem()
  const addAssignee = useAddTaskAssignee()
  const removeAssignee = useRemoveTaskAssignee()
  const addComment = useAddTaskComment()
  const startTimer = useStartTimer()
  const stopTimer = useStopTimer()

  const [newChecklist, setNewChecklist] = React.useState('')
  const [commentBody, setCommentBody] = React.useState('')
  const [celebrating, setCelebrating] = React.useState(false)

  // Close drawer on Escape
  React.useEffect(() => {
    if (!activeTaskId) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTaskDrawer()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeTaskId, closeTaskDrawer])

  const peopleMap = React.useMemo(() => {
    const map = new Map<string, Profile>()
    for (const p of people) map.set(p.id, p)
    if (profile) map.set(profile.id, profile)
    return map
  }, [people, profile])

  const canManage = canManageTask(profile, task)
  const canDelete = canDeleteTask(profile, task)

  const checklist = task?.checklist_items ?? []
  const doneCount = checklist.filter((c) => c.is_done).length
  const progressPct = checklist.length > 0 ? Math.round((doneCount / checklist.length) * 100) : 0

  const isRunningOnThisTask = activeTimer?.task_id === task?.id
  const totalLoggedMinutes = timeSummary.reduce((acc, row) => acc + row.total_minutes, 0)

  const handleStatusChange = (nextStatus: TaskStatus) => {
    if (!task) return
    updateStatus.mutate(
      { taskId: task.id, status: nextStatus },
      {
        onSuccess: () => {
          if (nextStatus === 'done') {
            setCelebrating(true)
            window.setTimeout(() => setCelebrating(false), 850)
          }
        },
      },
    )
  }

  const handleAddChecklist = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!task || !newChecklist.trim()) return
    await addChecklist.mutateAsync({
      taskId: task.id,
      text: newChecklist,
      position: checklist.length,
    })
    setNewChecklist('')
  }

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!task || !profile || !commentBody.trim()) return
    await addComment.mutateAsync({
      taskId: task.id,
      userId: profile.id,
      body: commentBody,
    })
    setCommentBody('')
  }

  const creatorName = task ? (peopleMap.get(task.created_by)?.full_name ?? 'Creator') : ''
  const ownerName = task ? (peopleMap.get(task.owner_id)?.full_name ?? 'Owner') : ''
  const assignedByIds = Array.from(
    new Set((task?.assignees ?? []).map((a) => a.assigned_by)),
  )
  const assignedByText =
    assignedByIds.length > 0
      ? assignedByIds.map((id) => peopleMap.get(id)?.full_name ?? 'Manager').join(', ')
      : 'Unassigned'

  const assignedSet = new Set((task?.assignees ?? []).map((a) => a.user_id))
  const availableToAssign = assignableUsers.filter((u) => !assignedSet.has(u.id))

  return (
    <>
      <CelebrationBurst active={celebrating} />
      <AnimatePresence>
        {activeTaskId && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeTaskDrawer}
              className="fixed inset-0 bg-slate-950/45 backdrop-blur-[2px]"
            />

            <motion.aside
              layoutId={!prefersReduced ? `task-card-${activeTaskId}` : undefined}
              initial={prefersReduced ? { opacity: 0 } : { x: '100%' }}
              animate={prefersReduced ? { opacity: 1 } : { x: 0 }}
              exit={prefersReduced ? { opacity: 0 } : { x: '100%' }}
              transition={{ type: 'spring', stiffness: 360, damping: 34 }}
              className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-border bg-card shadow-2xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between gap-3 border-b border-border px-6 py-4">
                <div className="flex min-w-0 items-center gap-2">
                  {task?.category && (
                    <Badge
                      style={{
                        backgroundColor: `${task.category.color}1A`,
                        color: task.category.color,
                      }}
                    >
                      {task.category.name}
                    </Badge>
                  )}
                  {task?.department && (
                    <Badge variant="outline" className="text-[11px]">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: task.department.color }}
                      />
                      {task.department.name}
                    </Badge>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {task && profile && (
                    <Button
                      type="button"
                      size="sm"
                      variant={isRunningOnThisTask ? 'destructive' : 'secondary'}
                      onClick={() => {
                        if (isRunningOnThisTask && activeTimer) {
                          stopTimer.mutate({ timeLogId: activeTimer.id })
                        } else {
                          startTimer.mutate({
                            taskId: task.id,
                            taskTitle: task.title,
                            userId: profile.id,
                          })
                        }
                      }}
                      className="gap-1.5"
                    >
                      {isRunningOnThisTask ? (
                        <>
                          <Square className="h-3.5 w-3.5 fill-current" />
                          Stop Timer
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current" />
                          Start Timer
                        </>
                      )}
                    </Button>
                  )}
                  {canDelete && task && (
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={async () => {
                        await deleteTask.mutateAsync(task.id)
                        closeTaskDrawer()
                      }}
                      title="Delete task"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={closeTaskDrawer}
                    aria-label="Close detail drawer"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Scrollable Body */}
              <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                {isLoading || !task ? (
                  <div className="space-y-4">
                    <Skeleton className="h-7 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                    <Skeleton className="h-24 w-full" />
                  </div>
                ) : (
                  <>
                    {/* Title + Provenance line */}
                    <div>
                      <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
                        {task.title}
                      </h2>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Created by <span className="font-medium text-foreground">{creatorName}</span>
                        {' · '}
                        Owner <span className="font-medium text-foreground">{ownerName}</span>
                        {' · '}
                        Assigned by{' '}
                        <span className="font-medium text-foreground">{assignedByText}</span>
                      </p>
                    </div>

                    {/* Status / Priority / Due */}
                    <div className="grid gap-3 rounded-2xl border border-border/80 bg-muted/35 p-4 sm:grid-cols-3">
                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Status
                        </span>
                        <Select value={task.status} onValueChange={handleStatusChange}>
                          <SelectTrigger className="h-8 bg-card">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(STATUS_META).map(([key, meta]) => (
                              <SelectItem key={key} value={key}>
                                {meta.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Priority
                        </span>
                        {canManage ? (
                          <Select
                            value={task.priority}
                            onValueChange={(v) =>
                              updateTask.mutate({
                                taskId: task.id,
                                updates: { priority: v as TaskPriority },
                              })
                            }
                          >
                            <SelectTrigger className="h-8 bg-card">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="low">Low</SelectItem>
                              <SelectItem value="medium">Medium</SelectItem>
                              <SelectItem value="high">High</SelectItem>
                              <SelectItem value="urgent">Urgent</SelectItem>
                            </SelectContent>
                          </Select>
                        ) : (
                          <div className="pt-1">
                            <PriorityBadge priority={task.priority} />
                          </div>
                        )}
                      </div>

                      <div className="space-y-1">
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Due Date
                        </span>
                        <div className="pt-0.5">
                          <DueDateBadge
                            dueAt={task.due_at}
                            status={task.status}
                            className={
                              isOverdue(task.due_at, task.status) ? 'font-semibold' : undefined
                            }
                          />
                        </div>
                      </div>
                    </div>

                    {/* Description */}
                    {task.description && (
                      <div className="space-y-1.5">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Description
                        </h3>
                        <p className="whitespace-pre-wrap rounded-2xl border border-border/70 bg-background/50 p-3.5 text-sm leading-relaxed text-foreground/90">
                          {task.description}
                        </p>
                      </div>
                    )}

                    {/* Assignees */}
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Assignees ({task.assignees?.length ?? 0})
                        </h3>
                        {canManage && profile && availableToAssign.length > 0 && (
                          <Select
                            value=""
                            onValueChange={(uid) => {
                              if (!uid) return
                              addAssignee.mutate({
                                taskId: task.id,
                                userId: uid,
                                assignedBy: profile.id,
                              })
                            }}
                          >
                            <SelectTrigger className="h-7 w-48 text-xs">
                              <span className="inline-flex items-center gap-1.5">
                                <UserPlus className="h-3.5 w-3.5" />
                                Add assignee
                              </span>
                            </SelectTrigger>
                            <SelectContent>
                              {availableToAssign.map((u) => (
                                <SelectItem key={u.id} value={u.id}>
                                  {u.full_name} ({ROLE_LABELS[u.role]})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(task.assignees ?? []).length === 0 ? (
                          <span className="text-xs text-muted-foreground">
                            No assignees yet.
                          </span>
                        ) : (
                          task.assignees?.map((a) => {
                            const person = peopleMap.get(a.user_id)
                            return (
                              <div
                                key={a.user_id}
                                className="inline-flex items-center gap-2 rounded-full border border-border bg-background/80 py-1 pl-1.5 pr-2.5 text-xs"
                              >
                                <UserAvatar
                                  name={person?.full_name}
                                  src={person?.avatar_url}
                                  className="h-6 w-6"
                                />
                                <span className="font-medium">
                                  {person?.full_name ?? 'Member'}
                                </span>
                                {canManage && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      removeAssignee.mutate({
                                        taskId: task.id,
                                        userId: a.user_id,
                                      })
                                    }
                                    className="ml-0.5 text-muted-foreground hover:text-destructive cursor-pointer"
                                    aria-label="Remove assignee"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            )
                          })
                        )}
                      </div>
                    </div>

                    {/* Checklist */}
                    <div className="space-y-3 rounded-2xl border border-border/80 bg-background/40 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          Checklist ({doneCount}/{checklist.length})
                        </h3>
                        <span className="text-xs font-semibold text-[#19A89D] tabular-nums">
                          {progressPct}%
                        </span>
                      </div>

                      {/* Smooth Progress Bar */}
                      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                        <motion.div
                          className="h-full rounded-full bg-gradient-to-r from-[#F1582E] to-[#19A89D]"
                          initial={false}
                          animate={{ width: `${progressPct}%` }}
                          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
                        />
                      </div>

                      <div className="space-y-2">
                        {checklist.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center gap-2.5 rounded-xl bg-card/80 px-3 py-2 text-sm border border-border/50"
                          >
                            <AnimatedCheckmark
                              checked={item.is_done}
                              onClick={() =>
                                toggleChecklist.mutate({
                                  taskId: task.id,
                                  itemId: item.id,
                                  isDone: !item.is_done,
                                })
                              }
                            />
                            <span
                              className={
                                item.is_done
                                  ? 'flex-1 text-muted-foreground line-through'
                                  : 'flex-1 text-foreground'
                              }
                            >
                              {item.text}
                            </span>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() =>
                                  deleteChecklist.mutate({
                                    taskId: task.id,
                                    itemId: item.id,
                                  })
                                }
                                className="text-muted-foreground/60 hover:text-destructive cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>

                      {canManage && (
                        <form onSubmit={handleAddChecklist} className="flex gap-2 pt-1">
                          <Input
                            placeholder="Add checklist item..."
                            value={newChecklist}
                            onChange={(e) => setNewChecklist(e.target.value)}
                            className="h-8 text-xs"
                          />
                          <Button type="submit" size="sm" variant="outline">
                            <Plus className="h-3.5 w-3.5" />
                            Add
                          </Button>
                        </form>
                      )}
                    </div>

                    {/* Time Breakdown */}
                    <div className="space-y-2.5 rounded-2xl border border-border/80 bg-background/40 p-4">
                      <div className="flex items-center justify-between">
                        <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" />
                          Time Logged
                        </h3>
                        <div className="text-xs font-semibold tabular-nums">
                          Total: {formatMinutes(totalLoggedMinutes)}
                          {task.estimated_minutes ? (
                            <span className="text-muted-foreground">
                              {' '}
                              / Est. {formatMinutes(task.estimated_minutes)}
                            </span>
                          ) : null}
                        </div>
                      </div>

                      {timeSummary.length === 0 ? (
                        <p className="text-xs text-muted-foreground">
                          No time logged yet. Click Start Timer above to begin tracking.
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {timeSummary.map((row) => (
                            <div
                              key={row.user_id}
                              className="flex items-center justify-between rounded-xl bg-card px-3 py-2 text-xs border border-border/50"
                            >
                              <div className="flex items-center gap-2">
                                <UserAvatar
                                  name={row.full_name}
                                  src={row.avatar_url}
                                  className="h-6 w-6"
                                />
                                <span className="font-medium">{row.full_name}</span>
                                {row.active_started_at && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#F1582E]">
                                    <PulseDot className="h-2 w-2" />
                                    Live
                                  </span>
                                )}
                              </div>
                              <span className="font-mono font-semibold tabular-nums">
                                {formatMinutes(row.total_minutes)} ({row.sessions_count}{' '}
                                {row.sessions_count === 1 ? 'log' : 'logs'})
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Comments */}
                    <div className="space-y-3">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <MessageSquare className="h-3.5 w-3.5" />
                        Comments ({comments.length})
                      </h3>

                      <div className="space-y-2.5">
                        {comments.map((c) => {
                          const author = peopleMap.get(c.user_id)
                          return (
                            <div
                              key={c.id}
                              className="flex items-start gap-2.5 rounded-2xl border border-border/60 bg-muted/30 p-3"
                            >
                              <UserAvatar
                                name={author?.full_name}
                                src={author?.avatar_url}
                                className="h-7 w-7 mt-0.5"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold">
                                    {author?.full_name ?? 'Teammate'}
                                  </span>
                                  <span className="text-[10px] text-muted-foreground">
                                    {timeAgoShort(c.created_at)}
                                  </span>
                                </div>
                                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-foreground/90">
                                  {c.body}
                                </p>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      <form onSubmit={handleAddComment} className="flex gap-2">
                        <Input
                          placeholder="Write a comment or handoff note..."
                          value={commentBody}
                          onChange={(e) => setCommentBody(e.target.value)}
                        />
                        <Button
                          type="submit"
                          size="sm"
                          disabled={addComment.isPending || !commentBody.trim()}
                        >
                          <Send className="h-3.5 w-3.5" />
                          Send
                        </Button>
                      </form>
                    </div>

                    {/* Activity Timeline */}
                    <div className="space-y-2.5 pb-4">
                      <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <ActivityIcon className="h-3.5 w-3.5" />
                        Activity Timeline
                      </h3>
                      <div className="space-y-2 border-l-2 border-border/80 pl-3.5">
                        {activity.map((act) => {
                          const actor = act.actor_id ? peopleMap.get(act.actor_id) : null
                          return (
                            <div key={act.id} className="relative text-xs">
                              <span className="absolute -left-[19px] top-1.5 h-2 w-2 rounded-full bg-[#19A89D]" />
                              <p className="text-foreground/90">
                                <span className="font-semibold">
                                  {actor?.full_name ?? 'System'}
                                </span>{' '}
                                {formatActivityText(act.action, act.meta ?? {})}
                              </p>
                              <p className="text-[10px] text-muted-foreground">
                                {format(new Date(act.created_at), 'MMM d, h:mm a')}
                              </p>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
