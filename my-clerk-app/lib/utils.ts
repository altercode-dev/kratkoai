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

// Rough language detection from a lead's text, used to adapt voice input to the
// customer's language. Cyrillic → Russian; Turkish-specific letters → Turkish; else English.
export function detectLang(text: string): 'ru' | 'tr' | 'en' {
  if (/[Ѐ-ӿ]/.test(text)) return 'ru'
  if (/[ğışİ]/.test(text)) return 'tr'
  return 'en'
}

// BCP-47 codes for the Web Speech API.
export const SPEECH_LANG: Record<'ru' | 'tr' | 'en', string> = {
  ru: 'ru-RU',
  tr: 'tr-TR',
  en: 'en-US',
}

// 3-tier urgency color for the SLA timer: green (healthy) → amber (<25% left) → red (overdue)
export function slaColor(slaMinutes: number, createdAt: number): string {
  const remaining = slaMinutes - (Date.now() - createdAt) / 60000
  if (remaining <= 0) return 'text-[#ff4d6a]'
  if (remaining < slaMinutes * 0.25) return 'text-[#ff8c42]'
  return 'text-[#00c48c]'
}

export function priorityColor(priority: string): string {
  if (priority === 'P1') return 'text-red-400'
  if (priority === 'P2') return 'text-yellow-400'
  return 'text-[#6b7a90]'
}

const TAG_PALETTES = [
  'text-[#00e5ff] bg-[#00e5ff]/10 border-[#00e5ff]/30',
  'text-[#7b5ea7] bg-[#7b5ea7]/10 border-[#7b5ea7]/30',
  'text-[#00c48c] bg-[#00c48c]/10 border-[#00c48c]/30',
  'text-[#f5c542] bg-[#f5c542]/10 border-[#f5c542]/30',
  'text-[#ff8c42] bg-[#ff8c42]/10 border-[#ff8c42]/30',
]

export function tagColor(tag: string): string {
  const hash = tag.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0)
  return TAG_PALETTES[hash % TAG_PALETTES.length]
}

export function highlightText(text: string, query: string): Array<{ text: string; hi: boolean }> {
  if (!query.trim()) return [{ text, hi: false }]
  const result: Array<{ text: string; hi: boolean }> = []
  const q = query.toLowerCase()
  let rest = text
  while (rest.length > 0) {
    const idx = rest.toLowerCase().indexOf(q)
    if (idx < 0) { result.push({ text: rest, hi: false }); break }
    if (idx > 0) result.push({ text: rest.slice(0, idx), hi: false })
    result.push({ text: rest.slice(idx, idx + q.length), hi: true })
    rest = rest.slice(idx + q.length)
  }
  return result
}
