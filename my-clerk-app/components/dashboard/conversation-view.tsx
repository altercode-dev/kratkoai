'use client'

import { useRef, useState, useEffect } from 'react'
import { useUser } from '@clerk/nextjs'
import { useTranslations } from 'next-intl'
import { useSendReply, useUpdateStatus } from '@/hooks/use-chats'
import { useSpeech } from '@/hooks/use-speech'
import { useConfetti } from '@/hooks/use-confetti'
import { useTypingIndicator } from '@/hooks/use-typing-indicator'
import { AIPanel } from './ai-panel'
import { useStore } from '@/stores/ui'
import { useToastStore } from '@/stores/toast'
import { renderMarkdown, renderMessage } from '@/lib/markdown'
import type { Chat } from '@/types'
import { formatTime, priorityColor, tagColor, detectLang, SPEECH_LANG } from '@/lib/utils'

interface Props {
  chat: Chat | null
  onBack: () => void
}

export function ConversationView({ chat, onBack }: Props) {
  const [view, setView] = useState<'chat' | 'notes'>('chat')
  const [draft, setDraft] = useState('')
  const [noteDraft, setNoteDraft] = useState('')
  const [aiOpen, setAiOpen] = useState(false)
  const [templateOpen, setTemplateOpen] = useState(false)
  const [tagPickerOpen, setTagPickerOpen] = useState(false)
  const [newTagInput, setNewTagInput] = useState('')
  const [showPreview, setShowPreview] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const replyRef = useRef<HTMLTextAreaElement>(null)
  const templateRef = useRef<HTMLDivElement>(null)
  const tagPickerRef = useRef<HTMLDivElement>(null)
  const t = useTranslations('chat')
  const tn = useTranslations('notes')
  const sendReply = useSendReply()
  const updateStatus = useUpdateStatus()
  const { user } = useUser()
  const { cannedResponses, chatTags, availableTags, addTag, removeTag, chatNotes, addNote, deleteNote } = useStore()
  const push = useToastStore((s) => s.push)
  const { isRecording, isSupported, start: startRecording, stop: stopRecording } = useSpeech((text) => setDraft(text))
  const { fire: fireConfetti } = useConfetti()
  const typingDots = useTypingIndicator(sendReply.isPending)
  const tags = chat ? (chatTags[chat.id] ?? []) : []
  const notes = chat ? (chatNotes[chat.id] ?? []) : []
  const unaddedTags = availableTags.filter((t) => !tags.includes(t))

  // Snippet expander: triggers when draft starts with '/'
  const snippetQuery = draft.startsWith('/') ? draft.slice(1).toLowerCase() : null
  const snippetResults = snippetQuery !== null
    ? cannedResponses.filter((r) =>
        r.label.toLowerCase().includes(snippetQuery) ||
        r.text.toLowerCase().includes(snippetQuery)
      )
    : []
  const snippetOpen = snippetQuery !== null && snippetResults.length > 0

  // Load saved draft or AI suggestion when chat changes
  useEffect(() => {
    stopRecording()
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    if (chat?.id) {
      const { aiAutoDraft, chatDrafts } = useStore.getState()
      const savedDraft = chatDrafts[chat.id]
      if (savedDraft) {
        setDraft(savedDraft)
      } else {
        const suggestion = chat.messages.findLast((m) => m.aiSuggestion)?.aiSuggestion
        setDraft(aiAutoDraft && suggestion ? suggestion : '')
      }
    } else {
      setDraft('')
    }
    setNoteDraft('')
    setAiOpen(false)
    setTemplateOpen(false)
    setShowPreview(false)
    setView('chat')
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chat?.id])

  // Auto-scroll to the newest message when the conversation grows (live updates)
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chat?.messages.length])

  // Persist draft to store (debounced 400ms)
  useEffect(() => {
    if (!chat?.id) return
    const chatId = chat.id
    const tid = setTimeout(() => {
      if (draft) {
        useStore.getState().setDraftForChat(chatId, draft)
      } else {
        useStore.getState().clearDraftForChat(chatId)
      }
    }, 400)
    return () => clearTimeout(tid)
  }, [draft, chat?.id])

  useEffect(() => {
    if (!templateOpen) return
    function onClickOutside(e: MouseEvent) {
      if (templateRef.current && !templateRef.current.contains(e.target as Node)) {
        setTemplateOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [templateOpen])

  useEffect(() => {
    if (!tagPickerOpen) return
    function onClickOutside(e: MouseEvent) {
      if (tagPickerRef.current && !tagPickerRef.current.contains(e.target as Node)) {
        setTagPickerOpen(false)
        setNewTagInput('')
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [tagPickerOpen])

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const active = document.activeElement
      const inInput = active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement
      if (inInput) return
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        replyRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      if (snippetOpen) { setDraft(''); return }
      if (isRecording) { stopRecording(); return }
      if (showPreview) { setShowPreview(false); return }
      if (aiOpen) { setAiOpen(false); return }
      if (chat) onBack()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [aiOpen, chat, isRecording, onBack, stopRecording, snippetOpen, showPreview])

  if (!chat) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-full gap-5 select-none px-8">
        <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect width="80" height="80" rx="24" fill="var(--kr-surface-2)" />
          <path d="M18 30a6 6 0 016-6h32a6 6 0 016 6v18a6 6 0 01-6 6H46l-8 6v-6h-14a6 6 0 01-6-6V30z" stroke="var(--kr-border-2)" strokeWidth="2" fill="none" strokeLinejoin="round"/>
          <circle cx="30" cy="39" r="2" fill="var(--kr-text-3)" />
          <circle cx="40" cy="39" r="2" fill="var(--kr-text-3)" />
          <circle cx="50" cy="39" r="2" fill="var(--kr-text-3)" />
        </svg>
        <div className="text-center space-y-2">
          <p className="font-mono text-sm font-semibold text-[var(--kr-text-2)]">{t('selectChat')}</p>
          <p className="font-mono text-[11px] text-[var(--kr-text-3)] leading-relaxed">
            Pick a conversation from the left panel<br/>
            or press{' '}
            <kbd className="border border-[var(--kr-border)] rounded px-1.5 py-0.5 text-[10px] bg-[var(--kr-surface-2)]">⌘K</kbd>
            {' '}to search
          </p>
        </div>
        <div className="flex items-center gap-6 mt-2">
          {[
            { key: 'J / K', label: 'Navigate chats' },
            { key: 'R', label: 'Focus reply' },
            { key: 'F', label: 'Focus mode' },
          ].map(({ key, label }) => (
            <div key={key} className="flex flex-col items-center gap-1">
              <kbd className="border border-[var(--kr-border)] rounded px-2 py-1 font-mono text-[10px] text-[var(--kr-text-3)] bg-[var(--kr-surface-2)]">{key}</kbd>
              <span className="font-mono text-[9px] text-[var(--kr-text-3)]">{label}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  async function handleSend() {
    const text = draft.trim()
    if (!text || !chat) return
    setDraft('')
    useStore.getState().clearDraftForChat(chat.id)
    try {
      await sendReply.mutateAsync({ chatId: chat.chatId, text })
      push(t('replySent'), 'success')
    } catch {
      push(t('replyFailed'), 'error')
    }
  }

  const hasAiSuggestion = chat.messages.some((m) => m.aiSuggestion)

  // Detect the lead's language from their own messages so the mic records the
  // language they're speaking (Russian lead → expect Russian, English → English).
  const leadLang = detectLang(
    chat.messages.filter((m) => m.role === 'user').map((m) => m.text).join(' ')
  )

  const draftWords = draft.trim().split(/\s+/).filter(Boolean).length
  const draftChars = draft.length

  return (
    <div className="flex flex-col h-full relative" aria-label="Conversation">
      {/* Header */}
      <div className="px-5 py-3 border-b border-[var(--kr-border)] bg-[var(--kr-surface)] shrink-0">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="md:hidden font-mono text-xs text-[var(--kr-text-3)] hover:text-[var(--kr-text)] mr-1"
              aria-label={t('backToList')}
            >
              {t('back')}
            </button>
            <div>
              <span className="font-mono text-sm font-bold text-[var(--kr-text)]">{chat.senderName}</span>
              <span className={`ml-3 font-mono text-[10px] font-bold ${priorityColor(chat.priority)}`}>
                {chat.priority}
              </span>
              <span className="ml-2 font-mono text-[10px] text-[var(--kr-text-3)] uppercase">{chat.category}</span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setAiOpen((v) => !v)}
              aria-label="Toggle AI panel"
              className={`font-mono text-[10px] px-3 py-1.5 rounded-md border transition-colors ${
                aiOpen
                  ? 'bg-[#7b5ea7]/20 text-[#7b5ea7] border-[#7b5ea7]/50'
                  : hasAiSuggestion
                    ? 'bg-[#7b5ea7]/10 text-[#7b5ea7] border-[#7b5ea7]/30 hover:bg-[#7b5ea7]/20'
                    : 'bg-transparent text-[var(--kr-text-3)] border-[var(--kr-border)] hover:border-[#7b5ea7]/30 hover:text-[#7b5ea7]'
              }`}
            >
              ✦ AI{hasAiSuggestion ? ' ·' : ''}
            </button>

            {chat.status !== 'resolved' && (
              <button
                onClick={() => updateStatus.mutate(
                  { chatId: chat.id, status: 'resolved' },
                  {
                    onSuccess: () => { fireConfetti(); push(t('resolved'), 'success') },
                    onError: () => push(t('actionFailed'), 'error'),
                  }
                )}
                className="font-mono text-[10px] px-3 py-1.5 rounded-md bg-[#00c48c]/10 text-[#00c48c] border border-[#00c48c]/30 hover:bg-[#00c48c]/20 transition-colors"
              >
                {t('resolve')}
              </button>
            )}
            {chat.status !== 'escalated' && (
              <button
                onClick={() => updateStatus.mutate(
                  { chatId: chat.id, status: 'escalated' },
                  {
                    onSuccess: () => push(t('escalated'), 'info'),
                    onError: () => push(t('actionFailed'), 'error'),
                  }
                )}
                className="font-mono text-[10px] px-3 py-1.5 rounded-md bg-[#ff4d6a]/10 text-[#ff4d6a] border border-[#ff4d6a]/30 hover:bg-[#ff4d6a]/20 transition-colors"
              >
                {t('escalate')}
              </button>
            )}
          </div>
        </div>

        {/* Tag row */}
        <div className="flex items-center gap-1.5 mt-2 flex-wrap">
          {tags.map((tag) => (
            <span
              key={tag}
              className={`inline-flex items-center gap-1 font-mono text-[9px] px-1.5 py-0.5 rounded border ${tagColor(tag)}`}
            >
              {tag}
              <button
                onClick={() => removeTag(chat.id, tag)}
                aria-label={`Remove tag ${tag}`}
                className="opacity-60 hover:opacity-100 leading-none"
              >
                ×
              </button>
            </span>
          ))}

          <div ref={tagPickerRef} className="relative">
            <button
              onClick={() => setTagPickerOpen((v) => !v)}
              className="font-mono text-[9px] px-1.5 py-0.5 rounded border border-dashed border-[var(--kr-border-2)] text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:border-[var(--kr-text-3)] transition-colors"
            >
              {t('addTag')}
            </button>

            {tagPickerOpen && (
              <div className="absolute top-full left-0 mt-1 w-48 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl shadow-xl overflow-hidden z-20">
                <div className="p-2 border-b border-[var(--kr-border)]">
                  <input
                    autoFocus
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newTagInput.trim()) {
                        addTag(chat.id, newTagInput.trim())
                        setNewTagInput('')
                        setTagPickerOpen(false)
                      }
                      if (e.key === 'Escape') setTagPickerOpen(false)
                    }}
                    placeholder={t('newTagPlaceholder')}
                    className="w-full bg-transparent font-mono text-[10px] text-[var(--kr-text)] placeholder-[var(--kr-text-3)] focus:outline-none"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto py-1">
                  {unaddedTags.length === 0 && !newTagInput && (
                    <p className="px-3 py-2 font-mono text-[10px] text-[var(--kr-text-3)]">{t('allTagsApplied')}</p>
                  )}
                  {(newTagInput
                    ? unaddedTags.filter((t) => t.includes(newTagInput))
                    : unaddedTags
                  ).map((tag) => (
                    <button
                      key={tag}
                      onClick={() => { addTag(chat.id, tag); setTagPickerOpen(false); setNewTagInput('') }}
                      className="w-full text-left px-3 py-1.5 font-mono text-[10px] text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)] transition-colors"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* View tabs */}
      <div className="flex border-b border-[var(--kr-border)] bg-[var(--kr-surface)] shrink-0">
        <button
          onClick={() => setView('chat')}
          className={`font-mono text-[10px] uppercase tracking-wider px-5 py-2 border-b-2 transition-colors ${
            view === 'chat'
              ? 'text-[#00e5ff] border-[#00e5ff]'
              : 'text-[var(--kr-text-3)] border-transparent hover:text-[var(--kr-text)]'
          }`}
        >
          {t('tab')}
        </button>
        <button
          onClick={() => setView('notes')}
          className={`font-mono text-[10px] uppercase tracking-wider px-5 py-2 border-b-2 transition-colors ${
            view === 'notes'
              ? 'text-[#f5c542] border-[#f5c542]'
              : 'text-[var(--kr-text-3)] border-transparent hover:text-[var(--kr-text)]'
          }`}
        >
          {tn('tab')}{notes.length > 0 && <span className="ml-1.5 text-[#f5c542]">{notes.length}</span>}
        </button>
      </div>

      {view === 'chat' ? (
        <>
          {/* Messages — timeline view */}
          <div className="flex-1 overflow-y-auto p-4" aria-live="polite" aria-label="Messages">
            {chat.messages.map((msg, i) => {
              const isUser = msg.role === 'user'
              const isSystem = msg.role === 'system'
              const prevMsg = chat.messages[i - 1]
              const isGrouped = !!(prevMsg && prevMsg.role === msg.role)
              const prevDay = prevMsg ? new Date(prevMsg.timestamp).toDateString() : null
              const thisDay = new Date(msg.timestamp).toDateString()
              const showDateSep = !prevMsg || prevDay !== thisDay
              const roleLabel = isUser ? 'Customer' : isSystem ? 'System' : (user?.firstName ?? 'Manager')
              const roleColor = isUser ? 'text-[var(--kr-text-3)]' : isSystem ? 'text-[#f5c542]' : 'text-[#00e5ff]'

              return (
                <div key={i}>
                  {/* Date separator */}
                  {showDateSep && (
                    <div className="flex items-center gap-3 my-4">
                      <div className="flex-1 h-px bg-[var(--kr-border)]" />
                      <span className="font-mono text-[9px] text-[var(--kr-text-3)] uppercase tracking-widest shrink-0">
                        {new Date(msg.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                      <div className="flex-1 h-px bg-[var(--kr-border)]" />
                    </div>
                  )}

                  <div className={`flex flex-col ${isUser ? 'items-start' : 'items-end'} ${isGrouped && !showDateSep ? 'mt-1' : 'mt-4'}`}>
                    {/* Role label — only first message in a consecutive group */}
                    {(!isGrouped || showDateSep) && (
                      <span className={`font-mono text-[9px] uppercase tracking-wider mb-1 px-1 ${roleColor}`}>
                        {roleLabel}
                      </span>
                    )}

                    <div className={`flex items-end gap-1.5 ${isUser ? '' : 'flex-row-reverse'}`}>
                      <div
                        className={`max-w-[75%] px-3.5 py-2.5 rounded-xl font-mono text-xs leading-relaxed ${
                          isSystem
                            ? 'bg-[#f5c542]/8 text-[var(--kr-text-2)] border border-[#f5c542]/20 italic text-center text-[10px]'
                            : isUser
                              ? 'bg-[var(--kr-surface-2)] text-[var(--kr-text)] rounded-tl-none'
                              : 'bg-[#00e5ff]/10 text-[var(--kr-text)] rounded-tr-none border border-[#00e5ff]/20'
                        }`}
                      >
                        {/* eslint-disable-next-line react/no-danger */}
                        <span dangerouslySetInnerHTML={{ __html: renderMessage(msg.text) }} />
                        {msg.aiConfidence !== undefined && (
                          <span className="ml-2 font-mono text-[8px] opacity-40">✦ {msg.aiConfidence}%</span>
                        )}
                      </div>
                      {/* Sent checkmark for manager messages */}
                      {!isUser && !isSystem && (
                        <svg className="w-3 h-3 text-[#00c48c]/50 shrink-0 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </div>

                    <span className="font-mono text-[9px] text-[var(--kr-text-3)] mt-0.5 px-1">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>
                </div>
              )
            })}
            {/* Typing indicator while reply is sending */}
            {sendReply.isPending && (
              <div className="flex flex-col items-end mt-2">
                <span className="font-mono text-[9px] uppercase tracking-wider mb-1 px-1 text-[#00e5ff]">
                  {user?.firstName ?? 'Manager'}
                </span>
                <div className="px-4 py-2.5 rounded-xl rounded-tr-none bg-[#00e5ff]/10 border border-[#00e5ff]/20 font-mono text-xs text-[#00e5ff] min-w-[48px] text-center tracking-widest">
                  {typingDots || '•'}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Reply box */}
          <div className="shrink-0 p-4 border-t border-[var(--kr-border)] bg-[var(--kr-surface)]">
            {/* Snippet expander dropdown */}
            {snippetOpen && (
              <div className="mb-2 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl shadow-2xl overflow-hidden max-h-48 overflow-y-auto">
                <p className="px-3 pt-2 pb-1 font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] border-b border-[var(--kr-border)]">
                  {t('cannedResponses')} — {t('snippetHint')}
                </p>
                {snippetResults.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => { setDraft(r.text); replyRef.current?.focus() }}
                    className="w-full text-left px-3 py-2 hover:bg-[var(--kr-surface-2)] transition-colors"
                  >
                    <p className="font-mono text-[11px] font-semibold text-[var(--kr-text)]">{r.label}</p>
                    <p className="font-mono text-[10px] text-[var(--kr-text-3)] truncate mt-0.5">{r.text}</p>
                  </button>
                ))}
              </div>
            )}

            {/* Write / Preview toggle */}
            <div className="flex items-center gap-3 mb-1.5">
              <div className="flex gap-0.5">
                <button
                  onClick={() => setShowPreview(false)}
                  className={`font-mono text-[9px] px-2 py-0.5 rounded transition-colors ${
                    !showPreview
                      ? 'text-[#00e5ff] bg-[#00e5ff]/10'
                      : 'text-[var(--kr-text-3)] hover:text-[var(--kr-text)]'
                  }`}
                >
                  {t('write')}
                </button>
                <button
                  onClick={() => setShowPreview(true)}
                  className={`font-mono text-[9px] px-2 py-0.5 rounded transition-colors ${
                    showPreview
                      ? 'text-[#00e5ff] bg-[#00e5ff]/10'
                      : 'text-[var(--kr-text-3)] hover:text-[var(--kr-text)]'
                  }`}
                >
                  {t('preview')}
                </button>
              </div>
              {draft && (
                <span className="font-mono text-[9px] text-[var(--kr-text-3)] ml-auto">
                  {draftChars} chars · {draftWords} words
                </span>
              )}
            </div>

            <div className="flex gap-2 items-end">
              {showPreview ? (
                <div
                  className="flex-1 bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-xl px-4 py-3 font-mono text-xs text-[var(--kr-text)] min-h-[66px] leading-relaxed"
                  // eslint-disable-next-line react/no-danger
                  dangerouslySetInnerHTML={{
                    __html: draft
                      ? renderMarkdown(draft)
                      : `<span style="color:var(--kr-text-3)">Nothing to preview</span>`,
                  }}
                />
              ) : (
                <textarea
                  ref={replyRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (snippetOpen && e.key === 'Enter' && !e.shiftKey && snippetResults.length > 0) {
                      e.preventDefault()
                      setDraft(snippetResults[0].text)
                      return
                    }
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleSend()
                    }
                  }}
                  placeholder={`${t('replyPlaceholder')}${draft === '' ? '  · type / for templates' : ''}`}
                  rows={2}
                  aria-label="Reply input"
                  className={`flex-1 bg-[var(--kr-bg)] border rounded-xl px-4 py-3 font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] resize-none focus:outline-none leading-relaxed transition-colors ${
                    isRecording
                      ? 'border-[#ff4d6a]/40 focus:border-[#ff4d6a]/60'
                      : 'border-[var(--kr-border)] focus:border-[#00e5ff]/40'
                  }`}
                />
              )}

              {/* Canned responses */}
              <div ref={templateRef} className="relative shrink-0">
                <button
                  onClick={() => setTemplateOpen((v) => !v)}
                  aria-label={t('insertTemplate')}
                  title={t('cannedResponses')}
                  className={`w-9 h-9 flex items-center justify-center rounded-xl border transition-colors ${
                    templateOpen
                      ? 'bg-[#00e5ff]/10 border-[#00e5ff]/40 text-[#00e5ff]'
                      : 'border-[var(--kr-border)] text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:border-[var(--kr-border-2)]'
                  }`}
                >
                  ⚡
                </button>

                {templateOpen && cannedResponses.length > 0 && (
                  <div className="absolute bottom-full right-0 mb-2 w-72 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl shadow-2xl overflow-hidden z-20">
                    <p className="px-3 pt-2.5 pb-1.5 font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] border-b border-[var(--kr-border)]">
                      {t('cannedResponses')}
                    </p>
                    <div className="max-h-56 overflow-y-auto py-1">
                      {cannedResponses.map((r) => (
                        <button
                          key={r.id}
                          onClick={() => { setDraft(r.text); setTemplateOpen(false); replyRef.current?.focus() }}
                          className="w-full text-left px-3 py-2.5 hover:bg-[var(--kr-surface-2)] transition-colors"
                        >
                          <p className="font-mono text-[11px] font-semibold text-[var(--kr-text)]">{r.label}</p>
                          <p className="font-mono text-[10px] text-[var(--kr-text-3)] truncate mt-0.5">{r.text}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {isSupported && (
                <button
                  type="button"
                  onClick={() => isRecording ? stopRecording() : startRecording(draft, SPEECH_LANG[leadLang])}
                  aria-label={isRecording ? t('stopRecording') : t('startRecording')}
                  title={isRecording ? t('stopRecording') : `${t('startRecording')} · ${leadLang.toUpperCase()}`}
                  className={`shrink-0 w-9 h-9 flex items-center justify-center rounded-xl border transition-colors ${
                    isRecording
                      ? 'bg-[#ff4d6a]/10 border-[#ff4d6a]/40 text-[#ff4d6a]'
                      : 'border-[var(--kr-border)] text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:border-[var(--kr-border-2)]'
                  }`}
                >
                  {isRecording ? (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#ff4d6a] animate-pulse" />
                  ) : (
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                      <line x1="12" y1="19" x2="12" y2="23"/>
                      <line x1="8" y1="23" x2="16" y2="23"/>
                    </svg>
                  )}
                </button>
              )}

              <button
                onClick={handleSend}
                disabled={!draft.trim() || sendReply.isPending || showPreview}
                aria-label={t('sendReply')}
                className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-[#00e5ff] text-[#0a0c10] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#00e5ff]/90 transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2L11 13" /><path d="M22 2L15 22 11 13 2 9l20-7z" />
                </svg>
              </button>
            </div>
            <p className="font-mono text-[9px] text-[var(--kr-text-3)] mt-1.5 pl-1">
              <kbd className="border border-[var(--kr-border)] rounded px-1">R</kbd> to focus ·{' '}
              <kbd className="border border-[var(--kr-border)] rounded px-1">Enter</kbd> to send ·{' '}
              <kbd className="border border-[var(--kr-border)] rounded px-1">ESC</kbd> to go back
            </p>
          </div>
        </>
      ) : (
        <>
          {/* Notes list */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {notes.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full gap-2 select-none">
                <p className="font-mono text-xs text-[var(--kr-text-3)]">{tn('empty')}</p>
                <p className="font-mono text-[10px] text-[var(--kr-text-3)]/60">{tn('emptyHint')}</p>
              </div>
            )}
            {notes.map((note) => (
              <div
                key={note.id}
                className="border-l-2 border-[#f5c542]/50 bg-[#f5c542]/5 rounded-r-xl px-4 py-3 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[9px] font-semibold text-[#f5c542]">{note.author}</span>
                    <span className="font-mono text-[9px] text-[var(--kr-text-3)]">{formatTime(note.createdAt)}</span>
                  </div>
                  <button
                    onClick={() => { deleteNote(chat.id, note.id); push(tn('deleted'), 'info') }}
                    aria-label={t('deleteNote')}
                    className="font-mono text-[10px] text-[var(--kr-text-3)] hover:text-[#ff4d6a] transition-colors"
                  >
                    ×
                  </button>
                </div>
                <p className="font-mono text-xs text-[var(--kr-text)] leading-relaxed whitespace-pre-wrap">{note.text}</p>
              </div>
            ))}
          </div>

          {/* Add note */}
          <div className="shrink-0 p-4 border-t border-[var(--kr-border)] bg-[var(--kr-surface)]">
            <div className="flex gap-2 items-end">
              <textarea
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && noteDraft.trim()) {
                    e.preventDefault()
                    addNote(chat.id, {
                      id: Date.now().toString(),
                      text: noteDraft.trim(),
                      author: user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? 'Agent',
                      createdAt: Date.now(),
                    })
                    setNoteDraft('')
                    push(tn('added'), 'success')
                  }
                }}
                placeholder={tn('placeholder')}
                rows={2}
                className="flex-1 bg-[#f5c542]/5 border border-[#f5c542]/20 rounded-xl px-4 py-3 font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] resize-none focus:outline-none focus:border-[#f5c542]/40 leading-relaxed"
              />
              <button
                onClick={() => {
                  if (!noteDraft.trim()) return
                  addNote(chat.id, {
                    id: Date.now().toString(),
                    text: noteDraft.trim(),
                    author: user?.fullName ?? user?.primaryEmailAddress?.emailAddress ?? 'Agent',
                    createdAt: Date.now(),
                  })
                  setNoteDraft('')
                  push(tn('added'), 'success')
                }}
                disabled={!noteDraft.trim()}
                className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-[#f5c542] text-[#0a0c10] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#f5c542]/90 transition-colors"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 2L11 13" /><path d="M22 2L15 22 11 13 2 9l20-7z" />
                </svg>
              </button>
            </div>
            <p className="font-mono text-[9px] text-[var(--kr-text-3)] mt-1.5 pl-1">
              {tn('teamOnly')}
            </p>
          </div>
        </>
      )}

      {/* AI Panel drawer */}
      {aiOpen && (
        <AIPanel
          chat={chat}
          onUseDraft={(text) => { setDraft(text); setAiOpen(false) }}
          onClose={() => setAiOpen(false)}
        />
      )}
    </div>
  )
}
