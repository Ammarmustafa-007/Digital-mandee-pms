import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatMinutes(totalMinutes: number | null | undefined): string {
  const mins = Math.max(0, Math.round(totalMinutes ?? 0))
  const hours = Math.floor(mins / 60)
  const rem = mins % 60
  if (hours === 0) return `${rem}m`
  if (rem === 0) return `${hours}h`
  return `${hours}h ${rem}m`
}

export function formatElapsedSeconds(totalSeconds: number): string {
  const secs = Math.max(0, Math.floor(totalSeconds))
  const hrs = Math.floor(secs / 3600)
  const mins = Math.floor((secs % 3600) / 60)
  const rem = secs % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(hrs)}:${pad(mins)}:${pad(rem)}`
}

export function getInitials(name: string | null | undefined): string {
  if (!name) return 'DM'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

export function timeAgoShort(timestamp: number | Date | string | null | undefined): string {
  if (!timestamp) return 'just now'
  const ms =
    typeof timestamp === 'number'
      ? timestamp
      : typeof timestamp === 'string'
        ? new Date(timestamp).getTime()
        : timestamp.getTime()
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000))
  if (diffSec < 10) return 'just now'
  if (diffSec < 60) return `${diffSec}s ago`
  const diffMin = Math.floor(diffSec / 60)
  if (diffMin < 60) return `${diffMin}m ago`
  const diffHr = Math.floor(diffMin / 60)
  if (diffHr < 24) return `${diffHr}h ago`
  const diffDays = Math.floor(diffHr / 24)
  return `${diffDays}d ago`
}

export function isOverdue(dueAt: string | null | undefined, status: string): boolean {
  if (!dueAt || status === 'done') return false
  return new Date(dueAt).getTime() < Date.now()
}
