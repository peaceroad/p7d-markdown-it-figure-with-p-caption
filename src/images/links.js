const targets = Symbol('figureImageLinks')

export const hasCaptionText = token => token.type !== 'html_inline' && token.content?.trim()
const hasLinkMarkup = token => token.type === 'link_open' || token.type === 'html_inline'

// Only needed when paragraph softbreaks cannot account for all source lines.
// Let markdown-it skip each entire image, including quoted titles and references.
const resolveMultilinePositions = (state, src, queue, count, map) => {
  const { md } = state
  if (!src.startsWith('![')) return
  const cursor = new md.inline.State(src, md, state.env || {}, [])
  let line = map[0] + 1
  let newline = src.indexOf('\n')
  for (let i = queue.length - count + 1; i < queue.length; i++) {
    if (newline === -1) {
      queue[i].line = line
      continue
    }
    md.inline.skipToken(cursor)
    while (cursor.pos < src.length && /[ \t\n]/.test(src[cursor.pos])) cursor.pos++
    if (!src.startsWith('![', cursor.pos)) return
    while (newline !== -1 && newline < cursor.pos) {
      line++
      newline = src.indexOf('\n', newline + 1)
    }
    if (line > map[1]) return
    queue[i].line = line
  }
}

export const queueImageLinks = (state, plan, items, map, imageLink) => {
  const { inlineToken: inline, imageCount } = plan.detection
  const caption = plan.captionAnalysis
  const queue = state[targets] ||= []
  // Removing an unnumbered label can leave the source nonempty but the caption blank.
  const shared = !items && caption?.inlineToken.children.some(hasCaptionText) ? caption.openToken : null
  let line = map ? map[0] + 1 : null
  let index = 0
  for (const image of inline.children) {
    if (image.type === 'softbreak' && line && line < map[1]) line++
    if (image.type !== 'image') continue
    const item = items?.[index]
    queue.push({
      image,
      inline: item?.inline || inline,
      label: item?.label || shared,
      figure: plan.figureStartToken,
      originalSrc: imageLink === true ? null : image.attrGet('src') || '',
      line,
      index,
      count: imageCount,
    })
    index++
  }
  if (imageCount > 1 && line && line < map[1] && inline.content) {
    resolveMultilinePositions(state, inline.content, queue, imageCount, map)
  }
}

// Reserve explicit IDs even on later captions. Only pay for this scan when
// an empty-alt image actually needs a generated reference.
const collectIds = tokens => {
  const ids = new Set()
  for (const token of tokens) {
    if (token.attrs) ids.add(token.attrGet('id'))
    if (token.children) {
      for (const child of token.children) {
        if (child.attrs) ids.add(child.attrGet('id'))
      }
    }
  }
  return ids
}

const safeHref = (value, src, md) => {
  if (value === null) return null
  if (typeof value !== 'string') throw new TypeError('imageLink must return a URL string or null')
  const trimmed = value.trim()
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return null
  const href = md.normalizeLink(trimmed)
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) && !/^https?:\/\//i.test(href)) return null
  if (!md.validateLink(href)) return null
  // Preserve the renderer's URL spelling, including decoded non-ASCII paths.
  return value === src ? src : href
}

const applyImageLinks = (state, opt) => {
  const { md, Token } = state
  let diagnostics = state.env?.figureImageDiagnostics
  if (Array.isArray(diagnostics)) diagnostics.length = 0
  else diagnostics = null
  const queue = state[targets]
  if (!queue) return
  delete state[targets]
  const env = state.env || (state.env = {})
  let ids
  let ordinal = 0
  const linkClass = opt.figureClassPrefix + 'img-link'
  const createLink = ({ image, figure, originalSrc, label, line, index, count }) => {
    const src = image.attrGet('src') || ''
    const alt = image.children?.length ? md.renderer.renderInlineAsText(image.children, md.options, env) : ''
    const needsLabel = !alt.trim()
    if (needsLabel && !label) return null
    const value = opt.imageLink === true ? src : opt.imageLink({
      src, originalSrc, alt, title: image.attrGet('title'), figureId: figure.attrGet('id'),
      imageIndex: index, imageCount: count, env,
    })
    const href = safeHref(value, src, md)
    if (!href) return null
    const open = new Token('link_open', 'a', 1)
    open.attrSet('href', href)
    open.attrSet('class', linkClass)
    if (needsLabel) {
      let id = label.attrGet('id')
      if (id === null) {
        ids ||= collectIds(state.tokens)
        do { id = 'f-img-caption-' + ++ordinal } while (ids.has(id))
        label.attrSet('id', id)
      }
      if (!id || /[\t\n\f\r ]/.test(id)) return null
      open.attrSet('aria-labelledby', id)
      if (!diagnostics) diagnostics = env.figureImageDiagnostics = []
      diagnostics.push({
        code: 'linked-image-empty-alt', line, src, imageIndex: index, imageCount: count,
        message: 'Linked image has empty alt text.',
      })
    }
    return open
  }

  // Each inline's targets are contiguous and in source order. Another rule
  // may have inserted its own links or raw HTML since figure planning.
  for (let start = 0, end; start < queue.length; start = end) {
    const { inline } = queue[start]
    end = start + 1
    while (end < queue.length && queue[end].inline === inline) end++
    const source = inline.children
    if (!source || (source.length > 1 && source.some(hasLinkMarkup))) continue
    let output
    let next = start
    for (let i = 0; i < source.length; i++) {
      const child = source[i]
      const open = next < end && child === queue[next].image ? createLink(queue[next++]) : null
      if (!open) {
        if (output) output.push(child)
        continue
      }
      const close = new Token('link_close', 'a', -1)
      open.level = close.level = child.level
      child.level++
      output ||= source.slice(0, i)
      output.push(open, child, close)
    }
    if (output) inline.children = output
  }
}

export const registerImageLinks = (md, opt) => {
  // renderer-image runs after replacements in either installation order.
  md.core.ruler.push('figure_image_link', state => applyImageLinks(state, opt))
}
