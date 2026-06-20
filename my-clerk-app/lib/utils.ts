import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const minutes = Math.floor(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

export function formatSLA(slaMinutes: number, createdAt: number): string {
  const elapsed = (Date.now() - createdAt) / 60000
  const remaining = slaMinutes - elapsed
  if (remaining <= 0) return 'Overdue'
  if (remaining < 60) return `${Math.floor(remaining)}m left`
  return `${Math.floor(remaining / 60)}h left`
}

export function priorityColor(priority: string): string {
  if (priority === 'P1') return 'text-red-400'
  if (priority === 'P2') return 'text-yellow-400'
  return 'text-[#6b7a90]'
}
