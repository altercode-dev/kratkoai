'use client'

import { useState } from 'react'
import { useStore } from '@/stores/ui'
import { useToastStore } from '@/stores/toast'
import type { CannedResponse } from '@/types'

export default function ResponsesPage() {
  const { cannedResponses, setCannedResponses } = useStore()
  const push = useToastStore((s) => s.push)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editLabel, setEditLabel] = useState('')
  const [editText, setEditText] = useState('')
  const [newLabel, setNewLabel] = useState('')
  const [newText, setNewText] = useState('')

  function startEdit(r: CannedResponse) {
    setEditingId(r.id)
    setEditLabel(r.label)
    setEditText(r.text)
  }

  function saveEdit() {
    if (!editLabel.trim() || !editText.trim()) return
    setCannedResponses(
      cannedResponses.map((r) =>
        r.id === editingId ? { ...r, label: editLabel.trim(), text: editText.trim() } : r
      )
    )
    setEditingId(null)
    push('Response updated', 'success')
  }

  function deleteResponse(id: string) {
    setCannedResponses(cannedResponses.filter((r) => r.id !== id))
    push('Response deleted', 'info')
  }

  function addResponse() {
    if (!newLabel.trim() || !newText.trim()) return
    const newResponse: CannedResponse = {
      id: Date.now().toString(),
      label: newLabel.trim(),
      text: newText.trim(),
    }
    setCannedResponses([...cannedResponses, newResponse])
    setNewLabel('')
    setNewText('')
    push('Response added', 'success')
  }

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] mb-1 uppercase tracking-widest">
        Canned Responses
      </h1>
      <p className="font-mono text-[10px] text-[var(--kr-text-3)] mb-6">
        Quick-insert templates for the reply box (⚡ button in conversations).
      </p>

      <div className="max-w-xl space-y-3">
        {cannedResponses.map((r) =>
          editingId === r.id ? (
            <div key={r.id} className="bg-[var(--kr-surface)] border border-[#00e5ff]/40 rounded-xl p-4 space-y-3">
              <input
                autoFocus
                value={editLabel}
                onChange={(e) => setEditLabel(e.target.value)}
                placeholder="Label (e.g. Greeting)"
                className="w-full bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-lg px-3 py-2 font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] focus:outline-none focus:border-[#00e5ff]/40"
              />
              <textarea
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                placeholder="Response text…"
                rows={3}
                className="w-full bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-lg px-3 py-2 font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] resize-none focus:outline-none focus:border-[#00e5ff]/40 leading-relaxed"
              />
              <div className="flex gap-2">
                <button
                  onClick={saveEdit}
                  disabled={!editLabel.trim() || !editText.trim()}
                  className="font-mono text-[10px] px-3 py-1.5 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Save
                </button>
                <button
                  onClick={() => setEditingId(null)}
                  className="font-mono text-[10px] px-3 py-1.5 rounded-lg border border-[var(--kr-border)] text-[var(--kr-text-3)] hover:text-[var(--kr-text)] transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div key={r.id} className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-4 flex items-start gap-3">
              <div className="flex-1 min-w-0">
                <p className="font-mono text-xs font-semibold text-[var(--kr-text)]">{r.label}</p>
                <p className="font-mono text-[11px] text-[var(--kr-text-3)] mt-1 leading-relaxed">{r.text}</p>
              </div>
              <div className="flex gap-1.5 shrink-0">
                <button
                  onClick={() => startEdit(r)}
                  className="font-mono text-[10px] px-2.5 py-1 rounded-md border border-[var(--kr-border)] text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:border-[var(--kr-border-2)] transition-colors"
                >
                  Edit
                </button>
                <button
                  onClick={() => deleteResponse(r.id)}
                  className="font-mono text-[10px] px-2.5 py-1 rounded-md border border-[#ff4d6a]/30 text-[#ff4d6a] hover:bg-[#ff4d6a]/10 transition-colors"
                >
                  Delete
                </button>
              </div>
            </div>
          )
        )}

        {cannedResponses.length === 0 && (
          <p className="font-mono text-[11px] text-[var(--kr-text-3)] py-4 text-center">
            No canned responses yet. Add one below.
          </p>
        )}

        {/* Add new */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-4 space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--kr-text-3)]">Add New</p>
          <input
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="Label (e.g. Greeting)"
            className="w-full bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-lg px-3 py-2 font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] focus:outline-none focus:border-[#00e5ff]/40"
          />
          <textarea
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Response text…"
            rows={3}
            onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey) addResponse() }}
            className="w-full bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-lg px-3 py-2 font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] resize-none focus:outline-none focus:border-[#00e5ff]/40 leading-relaxed"
          />
          <button
            onClick={addResponse}
            disabled={!newLabel.trim() || !newText.trim()}
            className="font-mono text-[10px] uppercase tracking-wider px-4 py-2 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Add Response
          </button>
        </div>
      </div>
    </div>
  )
}
