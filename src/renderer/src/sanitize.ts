import DOMPurify from 'dompurify'

const purify = DOMPurify(window)

purify.setConfig({
  ALLOWED_TAGS: [
    'p',
    'br',
    'b',
    'i',
    'em',
    'strong',
    'a',
    'ul',
    'ol',
    'li',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'blockquote',
    'pre',
    'code',
    'img',
    'figure',
    'figcaption',
    'table',
    'thead',
    'tbody',
    'tr',
    'th',
    'td',
    'div',
    'span',
    'hr',
    'sup',
    'sub',
    'dl',
    'dt',
    'dd',
    'video',
    'source',
    'audio'
  ],
  ALLOWED_ATTR: [
    'href',
    'src',
    'alt',
    'title',
    'class',
    'id',
    'target',
    'rel',
    'width',
    'height',
    'loading',
    'decoding',
    'controls',
    'type'
  ],
  ALLOW_DATA_ATTR: false
})

export function sanitizeHtml(dirty: string): string {
  return purify.sanitize(dirty, { RETURN_TRUSTED_TYPE: false }) as string
}
