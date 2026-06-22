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
