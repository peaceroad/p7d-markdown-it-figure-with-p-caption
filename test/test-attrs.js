import assert from 'node:assert/strict'
import MarkdownIt from 'markdown-it'
import fork from '@peaceroad/markdown-it-attrs'
import upstream from 'markdown-it-attrs'
import fence from '@peaceroad/markdown-it-renderer-fence'
import footnotes from '@peaceroad/markdown-it-footnote-here'
import figure from '../index.js'

const options = { imageLink: true, autoLabelNumber: true, notes: { enabled: true } }
const caption = 'Figure. Title {#cap .heading}'
const image = '![A `B`][x]{#im .photo} {#fig .wide}\n\n[x]: /x'
const source = caption + '\n\n' + image
const fallback = 'Figure. Map\n\n![A](a) {.wide}'
const only = new MarkdownIt().use(figure)
assert.equal(only.render(source), new MarkdownIt().render(source))
assert.match(only.render(fallback.replace('.wide', 'data-x="x}y"')), /data-x="x}y"/)
assert.equal(only.render(fallback + ' prose {#id}'), new MarkdownIt().render(fallback + ' prose {#id}'))
assert.match(only.render(fallback), /<figure class="f-img wide">/)
assert.match(only.render(caption + '\n\n![](a)'), /Title \{#cap .heading\}/)

// Fence placement belongs to renderer-fence, independent of the figure and
// the identically named option on either attrs plugin.
const checkFenceOwnership = (md, onPre, hasAttrs = true) => {
  for (const [lang, tag, label, override = ''] of [
    ['js', 'code', 'Code'], ['console', 'samp', 'Terminal'],
    ['bash', 'samp', 'Terminal', 'samp '], ['shell', 'code', 'Code', 'code '],
  ]) {
    const caption = label + '. Example' + (hasAttrs ? ' {#caption .heading}' : '')
    const block = '~~~' + lang + ' {' + override + '#snippet .demo title="Demo block" data-part=one start=7}\nrun & go\n~~~'
    for (const notes of [false, true]) {
      const target = block + (notes ? '\n~~~notes\n1: Explanation\n~~~' : '')
      const input = tag === 'code' ? caption + '\n\n' + target : target + '\n\n' + caption
      const html = md.render(input)
      assert.deepEqual(html.match(/<figure\b[^>]*>/g), ['<figure class="f-pre-' + tag + '">'])
      assert.deepEqual(html.match(/<figcaption\b[^>]*>/g), [
        hasAttrs ? '<figcaption id="caption" class="heading">' : '<figcaption>',
      ])
      const tags = html.match(/<(?:pre|code|samp)\b[^>]*>/g)
      assert.equal(tags.length, 2)
      const [pre, inner] = tags
      assert.ok(inner.startsWith('<' + tag + ' '))
      assert.ok(inner.includes('class="language-' + lang + (onPre ? '"' : ' demo"')))
      assert.match(inner, /data-pre-start="7"/)
      assert.match(inner, /counter-set:pre-line-number 7;/)
      assert.equal(inner.includes('data-pre-line-notes="true"'), notes)
      if (onPre) assert.match(pre, /class="demo"/)
      else assert.equal(pre, '<pre>')
      assert.doesNotMatch(pre, /language-|data-pre-start|counter-set|data-pre-line-notes/)
      assert.equal(html.match(/\bdemo\b/g)?.length, 1)
      for (const attr of ['id="snippet"', 'data-part="one"', 'title="Demo block"']) {
        assert.ok((onPre ? pre : inner).includes(attr))
        assert.equal(html.split(attr).length, 2)
      }
      assert.equal(html.match(/run &amp; go/g)?.length, 1)
      assert.equal(html.match(/ Example<\/figcaption>/g)?.length, 1)
      assert.equal(html.includes('pre-wrapper-line-notes'), notes)
      if (notes) {
        assert.equal(html.match(/Explanation/g)?.length, 1)
        assert.match(html, /<\/pre><ol class="pre-line-note-layer"/)
        if (tag === 'code') assert.match(html, /<\/figcaption>\n<div class="pre-wrapper-line-notes"/)
        else assert.match(html, /<\/ol><\/div>\n<figcaption\b/)
        const links = [...html.matchAll(/href="#([^"]+)"/g)]
        assert.equal(links.length, 2)
        for (const [, id] of links) assert.equal(html.split('id="' + id + '"').length, 2)
      }
    }
  }
}

// A mismatched label must stay in the document as an ordinary paragraph.
const checkFenceCaption = (md, info, kind, tag = kind) => {
  const terminal = '端末：現在のディレクトリ'
  const listing = 'Code. Current directory'
  const block = '~~~' + info + '\n$ pwd\n/work\n~~~'
  const target = md.render(block)
  assert.ok(target.includes('<' + tag + ' '), info)
  const valid = kind === 'samp' ? terminal : listing
  const invalid = kind === 'samp' ? listing : terminal
  const html = md.render(valid + '\n\n' + block)
  assert.ok(html.startsWith('<figure class="f-pre-' + kind + '">\n<figcaption>'), info)
  assert.ok(html.endsWith('</figcaption>\n' + target + '</figure>\n'), info)
  assert.equal(md.render(invalid + '\n\n' + block), '<p>' + invalid + '</p>\n' + target, info)
}

const checkFenceOverrides = md => {
  checkFenceCaption(md, 'bash {samp}', 'samp')
  checkFenceCaption(md, 'shell {code}', 'code')
  checkFenceCaption(md, 'bash {samp=false}', 'code')
  checkFenceCaption(md, 'shell {code="0"}', 'samp')
  checkFenceCaption(md, 'bash {code samp}', 'samp')
  checkFenceCaption(md, 'shell {samp code}', 'code')
  checkFenceCaption(md, 'bash {samp code samp}', 'code')
  checkFenceCaption(md, 'bash {samp SAMP=false}', 'code')
  checkFenceCaption(md, 'bash {title="example samp output" .samp}', 'code')
  checkFenceCaption(md, 'bash {samp} {#id}', 'code')
  checkFenceCaption(md, 'shell{code} {#id}', 'samp')
  checkFenceCaption(md, 'sh&#101;ll {code=false}', 'samp')
  checkFenceCaption(md, '{.language-console}', 'samp')
  checkFenceCaption(md, 'samp {.language-js}', 'code')
}

const checkNativeFences = md => {
  checkFenceCaption(md, 'bash {samp}', 'code')
  checkFenceCaption(md, 'shell {code}', 'samp', 'code')
}

checkNativeFences(only)
checkFenceOverrides(new MarkdownIt().use(figure).use(fence))

// Read the active renderer at render time, including after a replacement.
{
  const md = new MarkdownIt().use(figure)
  const standard = md.renderer.rules.fence
  md.use(fence, { sampLang: 'bash', langPrefix: 'lang-' })
  checkFenceCaption(md, 'bash', 'samp')
  checkFenceCaption(md, 'shell', 'code')
  checkFenceCaption(md, '{.lang-bash}', 'samp')
  md.renderer.rules.fence = standard
  checkNativeFences(md)
}

// Resolve each eligible fence once, even if only the second paragraph matches.
{
  const md = new MarkdownIt().use(fence).use(figure)
  const rule = md.renderer.rules.fence
  const resolveTag = rule.resolveTag
  const seen = []
  rule.resolveTag = token => {
    seen.push(token)
    return resolveTag(token)
  }
  const block = '~~~js\nx\n~~~'
  md.parse([block, block, '- ~~~js\n  x\n  ~~~\n  Code. Hidden'].join('\n\n'), {})
  assert.equal(seen.length, 0)
  const pair = md.parse([block, 'Code. Shared', block].join('\n\n'), {})
  assert.equal(seen.length, 1)
  assert.equal(seen[0], pair.find(t => t.type === 'fence'))
  const post = md.parse('Code. Wrong\n\n~~~bash {samp}\npwd\n~~~\n\nTerminal. Correct', {})
  assert.equal(seen.length, 2)
  assert.equal(seen[1], post.find(t => t.type === 'fence'))
  assert.ok(post.findIndex(t => t.type === 'figcaption_open') > post.indexOf(seen[1]))
}

// The highlighter can own the HTML wrapper. Its output does not change
// the caption mark and it must not be invoked during caption selection.
{
  let highlights = 0
  const md = new MarkdownIt({ highlight: () => {
    highlights++
    return '<pre><code>pwd</code></pre>'
  } }).use(figure).use(fence, { useHighlightPre: true })
  const tokens = md.parse('Terminal. Directory\n\n~~~bash {samp}\npwd\n~~~', {})
  assert.equal(highlights, 0)
  const html = md.renderer.render(tokens, md.options, {})
  assert.equal(highlights, 1)
  assert.match(html, /<figure class="f-pre-samp">\n<figcaption>/)
  assert.match(html, /<pre><code class="language-bash">pwd<\/code><\/pre>/)
}

for (const onPre of [true, false]) {
  const md = new MarkdownIt().use(figure).use(fence, onPre ? {} : { fenceAttrsOnPre: false })
  checkFenceOwnership(md, onPre, false)
}

const legacyFence = md => md.use(fence, { fenceAttrsOnPre: false })

for (const attrs of [upstream, fork]) {
  for (const first of [false, true]) {
    const setup = (filter, companions = []) => {
      const md = new MarkdownIt()
      if (first) md.use(attrs, filter)
      for (const plugin of companions) md.use(plugin)
      md.use(figure, options)
      if (!first) md.use(attrs, filter)
      return md
    }
    checkFenceOwnership(setup({}, [fence]), true)
    checkFenceOwnership(setup({ fenceAttrsOnPre: false }, [fence]), true)
    checkFenceOwnership(setup({ fenceAttrsOnPre: true }, [legacyFence]), false)

    checkFenceOverrides(setup({}, [fence]))
    const customFence = setup({ allowedAttributes: ['id'] }).use(fence, {
      highlightRenderer: 'api',
      customHighlight: { provider: 'custom', getRanges: () => [] },
      sampLang: 'shell,console,bash',
    })
    checkFenceCaption(customFence, 'bash', 'samp')
    checkFenceCaption(customFence, 'bash {code}', 'samp')
    checkFenceCaption(customFence, 'bash {code} {.blocked}', 'samp')
    const allowed = setup({ allowedAttributes: ['samp', 'code'] }).use(fence)
    checkFenceCaption(allowed, 'bash {samp #ignored}', 'samp')
    checkFenceCaption(allowed, 'shell {code #ignored}', 'code')
    const gated = setup({ allowedAttributes: ['id'] }, [fence])
    checkFenceCaption(gated, 'bash {samp}', 'code')
    gated.disable('curly_attributes')
    checkFenceCaption(gated, 'bash {samp}', 'samp')
    gated.enable('curly_attributes')
    checkFenceCaption(gated, 'bash {samp}', 'code')
    const delimited = setup({ leftDelimiter: '[', rightDelimiter: ']' }, [fence])
    checkFenceCaption(delimited, 'bash [samp]', 'samp')
    checkFenceCaption(delimited, 'shell [code]', 'code')

    const md = setup({})
    checkNativeFences(md)
    const html = md.render(source)
    const classes = md.render('Figure. Test {#cap .f-img .keep .f-img-label .f-img}\n\n![](a)')
    assert.match(classes, /<figcaption id="cap" class="keep f-img-label">/)
    assert.match(html, /<figure class="f-img wide" id="fig">/)
    assert.match(html, /<figcaption id="cap" class="heading">/)
    assert.match(html, /<a href="\/x" class="f-img-link"><img src="\/x" alt="A B" id="im" class="photo"><\/a>/)
    assert.equal(md.parse(source, {}).find(t => t.children?.[0]?.type === 'link_open').children[1].meta.label, 'X')
    const linked = '[![A](a){.photo}](url){#link}'
    assert.equal(md.render(linked), new MarkdownIt().use(attrs).render(linked))
    const table = 'Table. Stats {#cap}\n\n| Value |\n| --- |\n| Data |\n\n{#tab .values}'
    assert.match(md.render(table), /<figcaption id="cap">.*Stats<\/figcaption>\n<table id="tab" class="values">/)
    const notes = setup({}, [footnotes]).render(
      'Table. Stats {#cap}\n\n| Value |\n| --- |\n| [^tn-a] |\n\n[^tn-a]: Detail\n\nBody',
    )
    assert.match(notes, /<figcaption id="cap">.*Table 1<span/)
    assert.match(notes, /href="#table-local-1-note-1"/)
    assert.equal(notes.match(/Detail/g)?.length, 1)
    assert.match(notes, /<\/aside>\n<\/figure>\n<p>Body<\/p>/)

    for (const filter of [{ allowedAttributes: ['id'] }, { allowedAttributeValues: ['im', 'cap', 'fig'] }]) {
      const host = new MarkdownIt().use(attrs, filter)
      const filtered = setup(filter)
      const result = filtered.render(source)
      assert.match(result, /<figure class="f-img" id="fig">/)
      assert.match(result, /<figcaption id="cap">/)
      assert.match(result, /<img src="\/x" alt="A B" id="im">/)
      for (const suffix of [' {.blocked} {.last}', ' {.blocked}\n{#fig}']) {
        const input = 'Figure. Title\n\n![A](a)' + suffix
        const baseline = host.render(input)
        const actual = filtered.render(input)
        if (baseline.includes('{.blocked}')) assert.equal(actual, baseline)
        else assert.match(actual, /<figure class="f-img" id="fig">/)
        assert.doesNotMatch(actual, /class="[^"]*blocked/)
      }
      assert.match(filtered.render(fallback), /<figure class="f-img">/)
      for (const renderer of [fence, legacyFence]) {
        const listing = setup(filter, [renderer])
        checkFenceCaption(listing, 'bash {samp}', 'code')
        checkFenceCaption(listing, 'shell {code}', 'samp')
        checkFenceCaption(listing, 'bash {samp} {.blocked}', 'code')
        checkFenceCaption(listing, 'shell{code} {.blocked}', 'samp')
        for (const [lang, label, tag] of [['js', 'Code', 'code'], ['samp', 'Terminal', 'samp']]) {
          const input = label + '. Test {#cap}\n\n~~~' + lang +
            ' {#demo .blocked start=7}\nrun\n~~~\n~~~notes\n1: Explanation\n~~~'
          const html = listing.render(input)
          assert.match(html, /<figcaption id="cap">.*Test<\/figcaption>\n<div class="pre-wrapper-line-notes"/)
          const owner = renderer === fence ? 'pre' : tag
          const ids = [...html.matchAll(/<(\w+)\b[^>]* id="demo"/g)]
          assert.deepEqual(ids.map(match => match[1]), filter.allowedAttributeValues ? [] : [owner])
          assert.doesNotMatch(html, /blocked|data-pre-start|counter-set/)
          assert.equal(html.match(/Explanation/g)?.length, 1)
          assert.match(html, /<\/ol><\/div>\n<\/figure>/)
        }
      }
    }
    for (const filter of [{}, { fenceAttrsOnPre: false }]) {
      const block = '~~~js {#demo .style}\nrun\n~~~'
      const host = new MarkdownIt().use(attrs, filter).render(block)
      assert.match(host, /id="demo"/)
      assert.ok(setup(filter).render('Code. Test\n\n' + block).includes(host))
    }
    const custom = setup({ leftDelimiter: '[', rightDelimiter: ']' })
    assert.equal(custom.render(fallback), new MarkdownIt().render(fallback))
    custom.disable('curly_attributes')
    assert.match(custom.render(fallback), /<figure class="f-img wide">/)
    custom.enable('curly_attributes')
    assert.equal(custom.render(fallback), new MarkdownIt().render(fallback))
  }
}
console.log('Passed figure attribute tests.')
