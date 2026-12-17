import assert from 'node:assert/strict'
import MarkdownIt from 'markdown-it'
import attrs from 'markdown-it-attrs'
import rendererImage from '@peaceroad/markdown-it-renderer-image'
import figure from '../index.js'

const create = (options = {}) => new MarkdownIt().use(figure, options)
const group = { multipleImageCaptions: true }
const linked = { imageLink: true }
const pair = '![変更前](a.png) ![変更後](b.png)'
const labelled = '![図1　変更前](a.png) ![変更後](b.png)'
const sub = '![図　変更前](a.png) ![図　変更後](b.png)'
const parent = '図　比較'
const both = { ...group, ...linked }
const caption = source => source + '\n\n' + parent

for (const value of [null, undefined, 1, [], 'true', { combine: 1 }, { unknown: true }]) {
  assert.throws(() => create({ multipleImageCaptions: value }), /multipleImageCaptions/)
}
for (const value of [null, undefined, 0, 'yes', {}]) {
  assert.throws(() => create({ imageLink: value }), /imageLink/)
}

{
  const legacy = create()
  const off = create({ multipleImageCaptions: false, imageLink: false })
  for (const source of [pair, labelled, sub, caption(sub), caption(pair)]) {
    assert.equal(off.render(source), legacy.render(source))
  }
  assert.match(legacy.render(labelled), /alt=""><img src="b.png" alt="変更後"/)
  assert.equal(create({ multipleImageCaptions: { combine: false } }).render(labelled), legacy.render(labelled))
  assert.equal(create({ multipleImageCaptions: { nested: false } }).render(caption(sub)), legacy.render(caption(sub)))
  assert.equal(create({ ...group, autoCaptionDetection: false }).render(caption(sub)), legacy.render(caption(sub)))
  assert.equal(create({ ...group, multipleImages: false }).render(labelled), new MarkdownIt().render(labelled))
}

{
  const md = create({ ...both, autoLabelNumber: true })
  const env = {}
  const html = md.render(caption(sub), env)
  assert.equal(html, `<figure class="f-img-horizontal">
<figure class="f-img">
<a href="a.png" class="f-img-link" aria-labelledby="f-img-caption-1"><img src="a.png" alt=""></a>
<figcaption id="f-img-caption-1">変更前</figcaption>
</figure>
<figure class="f-img">
<a href="b.png" class="f-img-link" aria-labelledby="f-img-caption-2"><img src="b.png" alt=""></a>
<figcaption id="f-img-caption-2">変更後</figcaption>
</figure>
<figcaption><span class="f-img-label">図1<span class="f-img-label-joint">　</span></span>比較</figcaption>
</figure>
`)
  assert.equal(env.figureImageDiagnostics.length, 2)
  assert.equal(md.render(caption(sub), env), html)
  assert.equal(env.figureImageDiagnostics.length, 2)
  const pre = md.render(parent + '\n\n' + sub + '\n\n![図　次](c.png)', env)
  assert.match(pre, /比較<\/figcaption>\n<figure class="f-img">/)
  assert.match(pre, /図2<span/)
  assert.match(pre, /id="f-img-caption-3"/)
  const unchanged = md.render(caption(pair), env)
  assert.deepEqual(env.figureImageDiagnostics, [])
  assert.doesNotMatch(unchanged, /aria-labelledby| id=/)
  assert.equal(unchanged.match(/<figure /g).length, 1)
  const mixed = md.render(caption(labelled))
  assert.match(mixed, /alt="図1　変更前"/)
  assert.equal(mixed.match(/<figure /g).length, 1)
  const maps = md.parse(caption(sub), {}).filter(token => token.type === 'figure_open')
  assert.deepEqual(maps.map(token => token.level), [0, 1, 1])
  assert.deepEqual(maps.map(token => token.map), [[0, 1], [0, 1], [0, 1]])
}

{
  const md = create({ ...both, autoAltCaption: true, autoLabelNumber: true })
  const html = md.render(labelled)
  assert.equal(html, `<figure class="f-img-horizontal">
<figcaption><span class="f-img-label">図1<span class="f-img-label-joint">　</span></span><span class="f-img-caption-item" id="f-img-caption-1">変更前<span class="f-img-position" data-f-img-position="left">（左）</span></span>、<span class="f-img-caption-item" id="f-img-caption-2">変更後<span class="f-img-position" data-f-img-position="right">（右）</span></span></figcaption>
<a href="a.png" class="f-img-link" aria-labelledby="f-img-caption-1"><img src="a.png" alt=""></a><a href="b.png" class="f-img-link" aria-labelledby="f-img-caption-2"><img src="b.png" alt=""></a>
</figure>
`)
  assert.equal(md.render(pair), html)
  assert.equal(md.render(sub), html)
  assert.equal(create(group).render(pair), new MarkdownIt().render(pair))
  const separate = '![図1　変更前](a.png) ![図2　変更後](b.png)'
  assert.equal(md.render(separate), new MarkdownIt().render(separate))
  const one = md.render('![図1　変更](a.png) ![](b.png)')
  assert.doesNotMatch(one, /caption-item|position/)
  assert.equal(one.match(/aria-labelledby="f-img-caption-1"/g).length, 2)
  const triple = '![One](a) ![Two](b) ![Three](c)'
  assert.match(md.render(triple), /left.*center.*right/)
  assert.match(md.render(triple.replaceAll(' ', '\n')), /top.*middle.*bottom/)
  assert.doesNotMatch(md.render(triple.replace(' ', '\n')), /data-f-img-position/)
  assert.doesNotMatch(md.render(triple + ' ![Four](d)'), /data-f-img-position/)
  assert.doesNotMatch(create({ multipleImageCaptions: { position: false } }).render(labelled), /position/)
  assert.match(md.render('![A](a) ![B](b)', { locale: 'ja' }), /（左）/)
  assert.match(md.render('![A](a) ![B](b)', { locale: 'en' }), /\(left\)/)
}

{
  const md = new MarkdownIt({ html: true }).use(figure, { ...both, autoCaptionInlineMarkdown: true })
  const titles = '![A](a "図　*前*") ![B](b "図　`後`")'
  const html = md.render(caption(titles))
  assert.match(html, /alt="A".*\n<figcaption><em>前<\/em>/)
  assert.match(html, /alt="B".*\n<figcaption><code>後<\/code>/)
  assert.doesNotMatch(html, /aria-labelledby|title=/)
  assert.match(md.render(titles), /<em>前<\/em>.*<code>後<\/code>/)
  assert.doesNotMatch(md.render(caption('![A](a "図　前") ![B](b "図　&lt;b&gt;後&lt;/b&gt;")')), /<b>後/)
  const htmlRef = md.render('![A][x] ![B][y]\n\n図　比較\n\n[x]: a "図　前"\n[y]: b "図　&lt;b&gt;後&lt;/b&gt;"')
  assert.match(htmlRef, /&lt;b&gt;後/)
}

{
  const md = new MarkdownIt({ html: true }).use(attrs).use(figure, {
    ...linked, imageOnlyParagraphWithoutCaption: true,
  })
  const env = {}
  const html = md.render('![図　Test](x)\n\n![](y)\n\n図　既存{#f-img-caption-1}', env)
  assert.match(html, /id="f-img-caption-2".*Test/)
  assert.match(html, /aria-labelledby="f-img-caption-1".*src="y"/)
  assert.equal(env.figureImageDiagnostics[1].line, 3)
  assert.match(md.render('![**text**](a)'), /<a href="a" class="f-img-link"><img src="a" alt="text"><\/a>/)
  for (const src of ['![](x)', '![  ](x)', 'text ![x](x)', '![x](x) text', '- ![x](x)', '<blockquote class="twitter-tweet">dummy</blockquote>']) {
    assert.doesNotMatch(md.render(src, env), /img-link/)
  }
  assert.deepEqual(env.figureImageDiagnostics, [])
  assert.equal(md.render('[![alt](a)](b)'), '<p><a href="b"><img src="a" alt="alt"></a></p>\n')
  assert.match(md.render('![図　例](x)\n\n図1　[example](dummy.html)'), /<a href="dummy.html">example<\/a>/)
}

{
  const md = create(both)
  for (const input of ['![図　単独](a)', labelled, caption(sub)]) {
    const tokens = md.parse(input)
    const html = md.renderer.render(tokens, md.options, {})
    assert.equal(html, md.render(input))
  }
}

{
  const md = new MarkdownIt({ html: true }).use(figure, { ...both, autoCaptionInlineMarkdown: true })
  const input = '![図　<br>](a) ![図　*比較*](b)'
  for (const source of [input, caption(input)]) {
    const env = {}
    const html = md.render(source, env)
    assert.doesNotMatch(html, /href="a"/)
    assert.match(html, /href="b" class="f-img-link" aria-labelledby="f-img-caption-1"/)
    assert.deepEqual(env.figureImageDiagnostics.map(d => d.imageIndex), [1])
  }
}

{
  const md = create(both)
  const env = {}
  const html = md.render('![図　前\n続き](a)\n![図　後 ![inner](dummy.png)](b)', env)
  assert.equal(html.match(/alt=""/g).length, 2)
  assert.deepEqual(env.figureImageDiagnostics.map(d => d.line), [1, 3])
  md.render('![](a "Figure. One\ncontinued")\n![](b "Figure. Two")', env)
  assert.deepEqual(env.figureImageDiagnostics.map(d => d.line), [1, 3])
  md.render('![](a "Figure. One\ncontinued") ![](b "Figure. Two") ![](c "Figure. Three")', env)
  assert.deepEqual(env.figureImageDiagnostics.map(d => d.line), [1, 2, 2])
  md.render('![](a\n"Figure. One") ![](b "Figure. Two")\n![](c "Figure. Three")', env)
  assert.deepEqual(env.figureImageDiagnostics.map(d => d.line), [1, 2, 3])
  md.render('![](a "Figure. One&#10;continued") ![](b "Figure. Two")\n![](c "Figure. Three")', env)
  assert.deepEqual(env.figureImageDiagnostics.map(d => d.line), [1, 1, 2])
}

{
  const seen = []
  const md = create({ ...group, imageLink: ({ figureId, imageIndex }) => {
    seen.push([figureId, imageIndex])
    return figureId + '-' + imageIndex + '.html'
  } })
  const html = md.render(caption(sub + ' {#comparison}'))
  assert.match(html, /href="comparison-1.html"/)
  assert.deepEqual(seen, [['comparison', 0], ['comparison', 1]])
}

{
  const md = create({ ...linked, removeUnnumberedLabel: true })
  const env = {}
  assert.doesNotMatch(md.render('![](a)\n\nFigure.', env), /img-link|aria-labelledby| id=/)
  assert.equal(env.figureImageDiagnostics, undefined)
  assert.match(md.render('![](a)\n\nFigure. *Example*', env), /aria-labelledby="f-img-caption-1"/)
  assert.equal(env.figureImageDiagnostics[0].imageCount, 1)
}

{
  const md = create(linked)
  md.core.ruler.before('figure_image_link', 'wrap_image', state => {
    const inline = state.tokens.find(token => token.children?.[0]?.type === 'image')
    const open = new state.Token('link_open', 'a', 1)
    open.attrSet('href', 'existing.html')
    inline.children.unshift(open)
    inline.children.push(new state.Token('link_close', 'a', -1))
  })
  const env = {}
  const html = md.render(caption('![](a.png)') + '\n\n![図　次](b.png)', env)
  assert.match(html, /<a href="existing.html"><img src="a.png" alt=""><\/a>/)
  assert.match(html, /href="b.png" class="f-img-link" aria-labelledby="f-img-caption-1"/)
  assert.deepEqual(env.figureImageDiagnostics.map(d => d.src), ['b.png'])
}

{
  const md = create({ imageLink: ({ imageIndex, src }) => imageIndex === 1 ? src : null })
  const html = md.render(caption('![A](a)\n![B](b)\n![C](c)'))
  assert.ok(html.includes('<img src="a" alt="A">\n<a href="b" class="f-img-link"><img src="b" alt="B"></a>\n<img src="c" alt="C">'))
}

for (const before of [true, false]) {
  const md = new MarkdownIt()
  const options = { urlImageBase: '/assets/', disableRemoteSize: true, checkImgExtensions: 'gif' }
  if (before) md.use(rendererImage, options)
  md.use(figure, both)
  if (!before) md.use(rendererImage, options)
  const html = md.render('![図　例](日本.png?a=1&b=2#part)')
  assert.match(html, /href="(\/assets\/日本.png\?a=1&amp;b=2#part)".*<img src="\1"/)
  assert.match(md.render(caption(sub)), /href="\/assets\/b.png".*<img src="\/assets\/b.png"/)
}

{
  const options = { imageOnlyParagraphWithoutCaption: true }
  for (const value of [null, '', 'javascript:alert(1)', 'DATA:image/png;base64,AAAA', 'file:///dummy', 'blob:dummy']) {
    assert.doesNotMatch(create({ ...options, imageLink: () => value }).render('![alt](a)'), /href=/)
  }
  assert.throws(() => create({ ...options, imageLink: async () => 'x' }).render('![alt](a)'), /URL string/)
  const calls = []
  const env = { pages: new Map([['a.png', '/pages/a?x=1&y=2']]) }
  const md = create({ ...options, imageLink: context => {
    calls.push(context)
    return context.env.pages.get(context.src) ?? null
  } }).use(rendererImage, { disableRemoteSize: true, checkImgExtensions: 'gif' })
  const html = md.render('![**first**](a.png "sample") ![next](b.png) {#group}', env)
  assert.match(html, /href="\/pages\/a\?x=1&amp;y=2"/)
  assert.equal(html.match(/<a /g).length, 1)
  assert.deepEqual(calls[0], { env, alt: 'first', src: 'a.png', originalSrc: 'a.png',
    title: 'sample', figureId: 'group', imageIndex: 0, imageCount: 2 })
  assert.equal(calls[1].imageIndex, 1)
}
{
  const md = create({ ...both, notes: { enabled: true } })
  const env = {}
  const html = md.render('![図　例（１）](a)\n![図　例（2）](b)\n\n図注：注記\n\n図1　比較\n\n出典：資料', env)
  assert.match(html, /例（１）<\/figcaption>/)
  assert.match(html, /例（2）<\/figcaption>\n<\/figure>\n<aside/)
  assert.match(html, /比較<p class="f-annotation f-source"/)
  assert.deepEqual(env.figureImageDiagnostics.map(d => [d.line, d.imageIndex, d.imageCount]), [[1, 0, 2], [2, 1, 2]])
  assert.equal(env.figureImageDiagnostics[0].code, 'linked-image-empty-alt')
}

{
  const md = create(both)
  let original
  md.core.ruler.before('figure_with_caption', 'capture_image', state => {
    original = state.tokens.find(t => t.type === 'inline').children[0]
  })
  const tokens = md.parse('![図　前][x] ![図　後][y]\n\n図　比較\n\n[x]: a.png\n[y]: b.png', {})
  const inline = tokens.find(t => t.children?.[0]?.type === 'link_open')
  assert.equal(inline.children[1], original)
  assert.equal(original.meta.label, 'X')
  assert.deepEqual(inline.children.map(t => t.level), [0, 1, 0])
}
console.log('Image group and link tests passed.')
