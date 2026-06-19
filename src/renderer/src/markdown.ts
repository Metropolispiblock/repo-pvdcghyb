// Minimal, dependency-free Markdown renderer for briefing/digest display.
function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function inline(s: string): string {
  return escapeHtml(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
}

export function renderMarkdown(md: string): string {
  const lines = md.split('\n')
  const out: string[] = []
  let inList = false
  let inOrdered = false

  const closeList = (): void => {
    if (inList) {
      out.push('</ul>')
      inList = false
    }
    if (inOrdered) {
      out.push('</ol>')
      inOrdered = false
    }
  }

  for (const raw of lines) {
    const line = raw.trimEnd()
    if (!line.trim()) {
      closeList()
      continue
    }

    const h = /^(#{1,6})\s+(.*)$/.exec(line)
    if (h) {
      closeList()
      const lvl = h[1].length
      out.push(`<h${lvl}>${inline(h[2])}</h${lvl}>`)
      continue
    }

    const ul = /^[-*+]\s+(.*)$/.exec(line)
    if (ul) {
      if (!inList) {
        closeList()
        out.push('<ul>')
        inList = true
      }
      out.push(`<li>${inline(ul[1])}</li>`)
      continue
    }

    const ol = /^\d+\.\s+(.*)$/.exec(line)
    if (ol) {
      if (!inOrdered) {
        closeList()
        out.push('<ol>')
        inOrdered = true
      }
      out.push(`<li>${inline(ol[1])}</li>`)
      continue
    }

    const quote = /^>\s+(.*)$/.exec(line)
    if (quote) {
      closeList()
      out.push(`<blockquote>${inline(quote[1])}</blockquote>`)
      continue
    }

    closeList()
    out.push(`<p>${inline(line)}</p>`)
  }
  closeList()
  return out.join('\n')
}
