const TELEGRAM_TAG_RE = /<(b|i|u|s|code|pre|a)\b/i

export function renderMarkdown(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code style="font-family:monospace;background:rgba(0,229,255,0.08);padding:0 4px;border-radius:3px;color:#00e5ff">$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" style="color:#00e5ff;text-decoration:underline" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\n/g, '<br>')
}

// Renders text that may contain Telegram Bot API HTML
// (b, i, u, s, code, pre, a) — falls back to markdown otherwise
export function renderMessage(text: string): string {
  if (!TELEGRAM_TAG_RE.test(text)) return renderMarkdown(text)

  return text
    .replace(/<b>([\s\S]*?)<\/b>/gi, '<strong>$1</strong>')
    .replace(/<i>([\s\S]*?)<\/i>/gi, '<em>$1</em>')
    .replace(/<u>([\s\S]*?)<\/u>/gi, '<u>$1</u>')
    .replace(/<s>([\s\S]*?)<\/s>/gi, '<s>$1</s>')
    .replace(
      /<pre>([\s\S]*?)<\/pre>/gi,
      '<pre style="font-family:monospace;background:rgba(0,0,0,0.3);padding:8px 12px;border-radius:6px;overflow-x:auto;font-size:11px;color:var(--kr-text);margin:4px 0">$1</pre>',
    )
    .replace(
      /<code>([\s\S]*?)<\/code>/gi,
      '<code style="font-family:monospace;background:rgba(0,229,255,0.08);padding:0 4px;border-radius:3px;color:#00e5ff">$1</code>',
    )
    .replace(/<a\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href, inner) => {
      const safe = /^https?:/i.test(href) ? href : '#'
      return `<a href="${safe}" style="color:#00e5ff;text-decoration:underline" target="_blank" rel="noopener noreferrer">${inner}</a>`
    })
    // Strip any remaining unknown tags
    .replace(/<(?!\/?(?:strong|em|u|s|code|pre|a|br)\b)[^>]+>/gi, '')
    .replace(/\n/g, '<br>')
}
