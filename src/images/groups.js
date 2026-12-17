import { analyzeCaptionStart } from 'p7d-markdown-it-p-captions'
import { hasCaptionText } from './links.js'

const defaults = { nested: true, combine: true, position: true }

export const normalizeMultipleImageCaptions = (value) => {
  if (value === false) return null
  if (value === true) return defaults
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    throw new TypeError('multipleImageCaptions must be a boolean or an options object')
  }
  for (const [key, flag] of Object.entries(value)) {
    if (!Object.hasOwn(defaults, key) || typeof flag !== 'boolean') {
      throw new TypeError('Invalid multipleImageCaptions.' + key)
    }
  }
  return { ...defaults, ...value }
}

const positions = {
  'img-horizontal': ['left', 'center', 'right'],
  'img-vertical': ['top', 'middle', 'bottom'],
}
const japanese = { left: '左', center: '中央', right: '右', top: '上', middle: '中央', bottom: '下' }

const textToken = (Token, content, level = 0) => {
  const token = new Token('text', '', 0)
  token.content = content
  token.level = level
  return token
}

const span = (Token, name, level = 0) => {
  const token = new Token(name ? 'span_open' : 'span_close', 'span', name ? 1 : -1)
  if (name) token.attrSet('class', name)
  token.level = level
  return token
}

// A group uses one source attribute throughout. Never interpret a later
// image's independent figure number as part of the first figure's caption.
export const analyzeImageGroup = (detection, first, opt, Token, nested) => {
  const { source } = first
  const firstLabel = first.label || analyzeCaptionStart(first.text, opt.imageCaptionMatch)
  if (firstLabel?.kind === 'label-only' || (nested && firstLabel?.hasExplicitNumber)) return null
  const body = firstLabel?.bodyText ?? first.text
  const items = [{ image: detection.imageToken, source, body, raw: first.raw }]
  const images = detection.inlineToken.children
  for (let i = 1; i < images.length; i++) {
    const image = images[i]
    if (image.type !== 'image') continue
    const alt = source === 'alt' && image.attrGet('alt')
    const raw = source === 'alt' ? alt || image.content : image.attrGet('title')
    const text = raw?.trim()
    if (!text) {
      if (nested || items.length > 1) return null
      continue
    }
    const label = analyzeCaptionStart(text, opt.imageCaptionMatch)
    if ((nested && !label) || label?.kind === 'label-only' || label?.hasExplicitNumber) return null
    items.push({ image, source, body: label?.bodyText ?? text, raw: alt ? null : raw })
  }

  if (items.length !== detection.imageCount) return items.length === 1 ? first : null
  const cursor = opt.parseAutoCaption && source === 'title' ? { pos: 0 } : null
  if (nested) {
    for (const item of items) {
      item.children = opt.parseAutoCaption?.(item, detection, cursor) || [textToken(Token, item.body)]
    }
    return { items }
  }
  const prefix = first.text.slice(0, first.text.length - body.length)
  const useJa = /[\u3040-\u30ff\u3400-\u9fff]/.test(prefix)
  const separator = useJa ? '、' : ', '
  const axis = opt.multipleImageCaptions.position && items.length <= 3 && positions[detection.tagName]
  const classBase = opt.figureClassPrefix + 'img'
  const parts = []
  const children = [textToken(Token, prefix)]
  for (let index = 0; index < items.length; index++) {
    const item = items[index]
    if (index) children.push(textToken(Token, separator))
    const label = span(Token, classBase + '-caption-item')
    children.push(label)
    const parsed = opt.parseAutoCaption?.(item, detection, cursor)
    if (opt.imageLink && (!parsed || parsed.some(hasCaptionText))) item.label = label
    if (parsed) {
      for (const token of parsed) {
        token.level++
        children.push(token)
      }
    } else children.push(textToken(Token, item.body, 1))
    let suffix = ''
    if (axis) {
      const position = axis[index === items.length - 1 ? 2 : index]
      suffix = useJa ? '（' + japanese[position] + '）' : ' (' + position + ')'
      const opening = span(Token, classBase + '-position', 1)
      opening.attrSet('data-f-img-position', position)
      children.push(opening, textToken(Token, suffix, 2), span(Token, null, 1))
    }
    children.push(span(Token, null))
    parts.push(item.body + suffix)
  }
  return { items, text: prefix + parts.join(separator), children }
}

const block = (Token, type, tag, nesting, level, map) => {
  const token = new Token(type, tag, nesting)
  token.block = true
  token.level = level
  if (map) token.map = map.slice()
  return token
}

export const prepareSubfigures = (plan, opt, Token, map) => {
  const level = plan.figureStartToken.level + 1
  const output = []
  for (const item of plan.subfigures) {
    const open = block(Token, 'figure_open', 'figure', 1, level, map)
    open.attrSet('class', opt.figureClassPrefix + 'img')
    const inline = block(Token, 'inline', '', 0, level + 1, map)
    inline.children = [item.image]
    const caption = block(Token, 'figcaption_open', 'figcaption', 1, level + 1, map)
    const body = block(Token, 'inline', '', 0, level + 2, map)
    body.content = item.body
    body.children = item.children
    if (opt.imageLink) {
      item.inline = inline
      if (body.children.some(hasCaptionText)) item.label = caption
    }
    output.push(
      open, textToken(Token, '', level + 1), inline, textToken(Token, '\n', level + 1),
      caption, body, block(Token, 'figcaption_close', 'figcaption', -1, level + 1, map),
      block(Token, 'figure_close', 'figure', -1, level, map),
    )
  }
  return output
}
