# Behavior and options reference

This document contains the detailed behavior and option reference for
`@peaceroad/markdown-it-figure-with-p-caption`. For installation, quick-start
guidance, recommended options, and representative conversions, start with the
[project README](../README.md).

## Contents

- [Behavior](#behavior)
  - [Experimental image options](#experimental-image-options)
    - [Multiple image captions](#multiple-image-captions)
    - [Image links](#image-links)
- [Behavior customization](#behavior-customization)
- [Figure annotations and local notes](#figure-annotations-and-local-notes)
- [Basic usage](#basic-usage)
- [Recommended options](#recommended-options)
- [Automatic numbering and integration API](numbering.md)
- [Complete conversion and option examples](examples.md)

## Behavior

Calling `.use(mditFigureWithPCaption)` more than once on the same markdown-it instance is intentionally a no-op after the first successful call, before later options are validated. Initial setup validates and registers the rule before setting its installed sentinel, so a failed first setup can be corrected on the same markdown-it instance. Create a separate instance when you need a different successful option set.

### Image

- Pure image paragraphs (`![...](...)`) become `<figure class="f-img">` blocks as soon as a caption paragraph (previous or next) or an auto-detected caption exists.
- Auto detection runs per image paragraph when `autoCaptionDetection` is `true` (default). The priority is:
    1. Caption paragraphs immediately before or after the image (standard syntax).
    2. Image `alt` text that `p7d-markdown-it-p-captions` recognizes as an image caption start (`Figure. `, `Figure 1. `, `図　`, `図1　`, etc.).
    3. Non-empty alt text when `autoAltCaption` is enabled, even if the title has a label.
    4. Image `title` attribute that matches the same labels.
    5. Non-empty title text when `autoTitleCaption` is enabled.
- Fallback options supply a label for unlabelled text.
  - `autoAltCaption`: `false`/`null` (off), `true`, or a string label. `true` uses locale-aware generated-label defaults from `p7d-markdown-it-p-captions`, so the label text and punctuation stay aligned with the upstream caption language data. A string is treated as a label stem that must be recognized by `p7d-markdown-it-p-captions`; setup throws if it cannot be parsed as an image caption label. Other value types are rejected. This plugin appends the default joint/space unless the string already ends with a recognized joint such as `.` / `。` / `:` / `　`. Empty alt text does not generate a fallback caption.
  - `autoTitleCaption`: same behavior but sourced from the image `title`. It stays off by default so other plugins can keep using the `title` attribute for metadata.
- Set `autoCaptionDetection: false` to disable the auto-caption workflow entirely.
- `autoCaptionInlineMarkdown` (boolean, default `false`) enables code spans,
  emphasis, strong emphasis, backslash escapes, and character references in
  auto-detected and fallback captions. It does not enable caption generation
  on its own. Explicit caption paragraphs use the ordinary Markdown rules.
  - With markdown-it's `html: true`, inline HTML such as `<br>` and
    `<a href="dummy.html">link</a>` passes through as written. Tags inside
    code spans always display as text. With `html: false`, tags display as text.
  - Markdown links, reference links, nested images, and automatic links are
    disabled in generated captions. Use an explicit caption paragraph for
    the full Markdown syntax.
  - See [alt and title examples](examples.md#auto-alttitle-detection) for
    code spans and HTML links.
  - When only decoded text is available, as with titles from reference
    definitions, captions stay plain text to avoid interpreting escaped
    markup as HTML. Reference images can still use formatting in their alt text.
- With `multipleImages: true` (default), a qualifying image paragraph gets one outer figure. Its class reflects the source layout:
  - `f-img-horizontal` when images sit on the same line (space-delimited).
  - `f-img-vertical` when separated only by soft breaks.
  - `f-img-multiple` for mixed layouts.
- By default automatic detection inspects only the first image in the paragraph. If it yields a caption, the entire figure reuses that caption while later images keep their own `alt`/`title`.
- Paragraphs that contain only images also convert when they appear inside loose lists (leave blank lines between items), blockquotes, or description lists.
- A paragraph at the start of a list item stays plain text, even with a caption marker such as `▼`. To put a caption before an image in a list, place another block before the caption and separate the blocks with blank lines.
- A media candidate that ultimately cannot be wrapped (for example, an image paragraph with trailing prose) no longer causes an adjacent caption paragraph to be decorated as a side effect. This is an intentional correctness fix from 0.19.0; valid figures retain the existing output.

### Experimental image options

Both options default to `false`. See [image groups and links](examples.md#image-groups-and-links)
for complete Markdown and HTML pairs.

#### Multiple image captions

`multipleImageCaptions: true` enables all three settings below. An object
can disable individual features, e.g. `{ nested: true, combine: true, position: false }`.
Omitted keys default to `true`. These settings require `multipleImages` and
`autoCaptionDetection`.

- `nested` applies with a preceding or following group caption. Use an
  unnumbered image label such as `Figure. ` or `図　` on every alt, or on
  every title when the first alt has no label. Each child figure displays
  the body of its own caption. Only the parent participates in numbering.
  Use titles for the labels to retain individual alt text. Mixed, missing
  or numbered labels leave the group flat and the attributes intact.
- `combine` applies without a group caption. The first image selects the
  source using normal fallback priority. For plain alt text enable
  `autoAltCaption`. Every subsequent image contributes its text from that
  same attribute, with an optional unnumbered label. Only the first image
  can specify a number. An empty remainder leaves a single group caption.
  A partial remainder or a later explicit number suppresses automatic
  captioning for the group. Separate independently numbered images with
  a blank line. Combined captions consume all contributing attributes.
  To preserve plain alt text when using labelled titles, leave
  `autoAltCaption` off. An enabled alt fallback takes priority over titles.
- `position` adds `span.f-img-position` inside each `span.f-img-caption-item`
  for two or three images in a row or column. The `data-f-img-position` values
  are `left`, `center`, `right` or `top`, `middle`, `bottom`. Japanese and English
  captions use their respective punctuation and position names. Mixed
  layouts and groups of four or more omit the position text.

Position follows Markdown source layout. If a theme stacks images on narrow
screens, hide the position with the same CSS condition used for that layout.
The plugin does not inject CSS or scripts.

```css
@media (max-width: 40rem) {
  .f-img-horizontal .f-img-position { display: none; }
}
```

#### Image links

`imageLink: true` adds `<a class="f-img-link">` to eligible Markdown images
inside figures. It does not create figures on its own. For captionless
image paragraphs, enable `imageOnlyParagraphWithoutCaption` as well.
Inline images in prose, existing Markdown links, raw HTML and social
embeds are unaffected. The optional `@peaceroad/markdown-it-renderer-image`
plugin can run in either installation order. Links use its rewritten `src`.

In a theme, match both `figure > img` and `figure > a.f-img-link > img`.
When styling only the group caption, use a direct child selector such as
`.f-img-horizontal > figcaption` to exclude nested captions.

To link selected images to detail pages, supply a synchronous callback.
For example, a host can pass a map of generated pages through `env`.

```js
const md = mdit().use(mditFigureWithPCaption, {
  imageLink: ({ src, env }) => env.imagePages?.get(src) ?? src,
})
const env = { imagePages: new Map([['merge.png', 'road-layout.html']]) }
md.render('![Two lanes merge](merge.png "Figure 1. Road layout")', env)
// The link opens road-layout.html. The image still loads merge.png.
```

The callback receives `src`, `originalSrc` (the image token URL before
renderer-image), `alt`, `title`, `figureId`, zero-based `imageIndex`,
`imageCount` and `env`. In nested figures, `figureId` is the
outer figure's ID (or `null`) and indices follow the original image order.
Return a relative or HTTP(S) URL, or `null` to skip that image.
Empty or rejected URLs produce no link. The callback sees
the alt and title remaining after caption generation. A consumed alt becomes
an empty string and a consumed title becomes `null`.

Nonblank alt text names the link. With empty alt, the link references
its individual caption, combined item or shared caption using
`aria-labelledby`. With neither alt nor caption the image stays unlinked.
This also applies when `removeUnnumberedLabel` removes the only text in
a shared caption or an individual caption contains only markup such as
`<br>`. A generated position alone does not name a link.
Existing caption IDs take priority. Generated IDs start at `f-img-caption-1`
on each render and skip IDs found on Markdown tokens. Hosts combining
separately rendered fragments or adding raw HTML must keep IDs and references
unique across the final document.

Each linked image with empty alt records `linked-image-empty-alt` in
`env.figureImageDiagnostics`, with `line` (one-based or null), `src`,
`imageIndex`, `imageCount` and `message`. The list resets per render with
links enabled. No console output is produced. A shared caption may give
multiple links the same name. A caption reference supplies a link name
but does not supply the [alt text required for image-only links](https://html.spec.whatwg.org/multipage/images.html#a-link-or-button-containing-nothing-but-the-image).
Provide meaningful per-image alt text and use titles or a separate paragraph
for captions when preparing accessible HTML or EPUB.

Read diagnostics from the same `env` object passed to `render`. The array
may be absent when the render has no warnings.

```js
const report = {}
md.render('![Figure. Road layout](merge.png)', report)
for (const { line, src, code } of report.figureImageDiagnostics ?? []) {
  console.warn(line, src, code)
}
```

### Table

- Eligible Markdown tables (including those produced by `markdown-it-multimd-table` or similar) convert into `<figure class="f-table">` blocks when they have a caption or enabled figure annotations/local notes.
- Caption paragraphs immediately before/after the table become `<figcaption>` elements in the same before/after position relative to the table, with local notes placed before a post-caption.

### Code block

- Captions labeled `Code. `, `Terminal. `, etc. wrap the fence in `<figure class="f-pre-code">` / `<figure class="f-pre-samp">`.
- In a list item, leave a blank line between the closing fence and its caption. In a tight list, the paragraph stays plain text and does not advance the counter. See [both list examples](examples.md#fence-captions-in-lists).
- If `roleDocExample: true`, these figures add `role="doc-example"`.

By default, `samp`, `shell` and `console` take terminal captions. Other
languages take code captions.

Starting in 0.25.0, this plugin uses the active fence renderer’s
`resolveTag(token)` to select the caption type, figure class and
[numbering mark](numbering.md#automatic-numbering) before highlighting.
`@peaceroad/markdown-it-renderer-fence` provides this method from 0.12.0
onward. When upgrading, check the labels on fences with an explicit tag
or a custom `sampLang` setting.

- For a `bash {samp}` transcript, change any `Code.` label to `Terminal.`
  or `端末：`. The figure gets `f-pre-samp` and `samp` keeps `language-bash`.
- Use `shell {code}` with `Code.` for a script. The figure gets `f-pre-code`
  and the `code` element keeps `language-shell`.

To treat plain `bash` fences as transcripts, configure the renderer once.
The `sampLang` list replaces the default list. Use `bash {code}` for an
individual script.

```js
md.use(rendererFence, { sampLang: 'shell,console,bash' })
```

The renderer also recognizes a language class on a fence with no language
or just `samp`, using its configured `langPrefix`. For example,
`{.language-console}` takes a terminal caption with the default settings.

With an attrs plugin, use its configured delimiters and allow `samp` or
`code` through its filters. Without attrs, use the final `{...}` group.
A value of `false` or `0` restores the language default. If the final group
is filtered out, an earlier group cannot supply the override.

The standard renderer, renderer-fence 0.11.x and other renderers without
`resolveTag` use the language-only caption convention above. With
`useHighlightPre: true`, a highlighter can keep its own `<pre><code>`
wrapper even when the caption and counter describe a terminal transcript.

The active fence renderer controls attribute placement. Since
renderer-fence 0.11.0, a fence such as
`js {#sample .demo start=7}` gives `pre` the ID `sample` and class `demo`.
The language class and line numbering stay on `code` or `samp`. A line note
wrapper stays inside the figure, separate from the caption. Attributes on
the caption paragraph stay on `figcaption` when an attrs plugin parses them.

To keep the 0.10.0 placement of general attributes on `code` or `samp`,
use `md.use(rendererFence, { fenceAttrsOnPre: false })`. Register at most one
attrs plugin. Both `markdown-it-attrs` and `@peaceroad/markdown-it-attrs`
can parse and filter the fence attributes in either registration order.
Their own `fenceAttrsOnPre` option only affects the standard fence renderer.

With the standard markdown-it renderer, both attrs plugins default to
`fenceAttrsOnPre: true`. In Node.js with markdown-it 15.2.2, upstream
5.0.1 can leave attributes on `code` when the host uses ESM. The fork
5.0.1-p7d.2 recognizes the standard renderer in both ESM and CommonJS.

### Blockquote

- Captioned blockquotes (e.g., `Source. A paragraph.` written immediately before or after `> ...`) become `<figure class="f-blockquote">` while keeping the original blockquote intact.

### Video & Audio

- Block HTML `<video>` and `<audio>` tags are detected as media figures (`<figure class="f-video">` and `<figure class="f-audio">`). A single-line tag parsed by markdown-it as inline HTML is not promoted to a block figure.
- A caption paragraph labeled `Video. ` / `Audio. ` (or any registered label) is promoted to `<figcaption>` before/after the media so controls remain unobstructed.

### Embedded content by iframe

- Eligible HTML blocks containing `<iframe>` elements use `<figure class="f-video">` when they point to known video hosts (YouTube `www.youtube.com`, `youtube.com`, `www.youtube-nocookie.com`, `youtube-nocookie.com`, Vimeo `player.vimeo.com`).
- `<div>` wrappers are treated as iframe-type embeds only when the same HTML block contains an `<iframe ...>` tag (for example common video wrapper markup).
- `videoWithoutCaption` enables captionless wrapping for `<video>` blocks and for iframes (including those nested in `<div>` wrappers) whose `src` host is a known YouTube/Vimeo provider. `iframeWithoutCaption` also enables captionless wrapping for iframe candidates generally. A known video iframe keeps the `f-video` classification through either option; a generic iframe requires `iframeWithoutCaption` and uses `f-iframe`.
- Blockquote-based social embeds (Twitter/X `twitter-tweet` / `twitter-video`, Mastodon `mastodon-embed`, Bluesky `bluesky-embed`, Instagram `instagram-media`, Threads `text-post-media`) are treated like iframe-type embeds when their class list contains one of those provider classes. Extra classes, `data-*` attributes, inline styles, SVG content, and the embed-script host do not block detection. When wrapping is enabled by a caption or `iframeTypeBlockquoteWithoutCaption`, they use `<figure class="f-img">` by default so the caption label behaves like an image label; quote labels are also accepted. You can override that figure class with `figureClassThatWrapsIframeTypeBlockquote` or the global `allIframeTypeFigureClassName`.
- Twitter/X embeds preserve `data-status="hidden"`, `x.com` post links, and either `platform.x.com/widgets.js` or the legacy `platform.twitter.com/widgets.js`. The `twitter-video` class uses the same social-embed wrapper and caption options as `twitter-tweet`; captionless wrapping requires `iframeTypeBlockquoteWithoutCaption: true`.
- When blank lines split a recognized social embed into HTML and paragraph tokens, consecutive paragraph fragments ending with `</blockquote>` and a complete adjacent script are reassembled as raw HTML. The script can follow on the same line, on the next line, or after blank lines in a separate HTML block. Caption pairing includes that source script before collection, so a caption after the script still belongs to the embed. Blank-line counts inside the post are retained when token source maps are valid. Reassembly also runs without a caption or captionless wrapping, avoiding extra Markdown paragraph tags inside the provider markup. Incomplete or structurally ambiguous split ranges remain unchanged.
- `p7d-markdown-it-p-captions` ships with a `Slide.` label. When you use it (for example with Speaker Deck or SlideShare iframes), the `<figure>` wrapper automatically switches to `f-slide` (or whatever you set via `figureClassThatWrapsSlides`) so slides can get their own layout. If `allIframeTypeFigureClassName` is also configured, that class takes precedence even for slides, so you get a uniform embed wrapper without touching the slide option.
- Other eligible iframe blocks use `<figure class="f-iframe">` unless you override the class via `allIframeTypeFigureClassName`. Eligibility still requires a caption or the corresponding captionless-wrapping option.

### Social embed scripts

By default, complete empty external loader scripts adjacent to recognized
social blockquotes are collected at the end of the current render's block
token sequence, outside figures and nested Markdown containers. This also
runs when captionless figure wrapping is disabled. Even a single loader moves
to the end. All source embed elements therefore precede their collected
loaders, including when an async loader executes as soon as it is fetched.
Collected loaders appear in first-occurrence order; their async/defer
attributes and original HTML spelling are preserved.

Collection recognizes X loaders on `platform.x.com` / `platform.twitter.com`,
Bluesky on `embed.bsky.app`, Instagram on `instagram.com` / `www.instagram.com`,
and Threads on `threads.com` / `www.threads.com` / `threads.net` /
`www.threads.net`. Mastodon loaders must share the HTTP(S) origin of the
blockquote's `data-embed-url`, supporting independent instances. Loader paths
are not hardcoded. Ordinary scripts, standalone scripts not attached to a
recognized embed, legacy iframe scripts, and unknown loader hosts remain in
place. Inline bodies, module scripts, event-handler attributes, duplicate or
malformed attributes, nested quotes, and ambiguous HTML siblings also remain
in place. Fragments containing raw-text or inert elements (such as `textarea`,
`title`, `noscript`, or `template`) or HTML declarations/comments are not
collected. Closing-tag spellings inside quoted attributes also prevent
collection, so script-like source content cannot become an active loader.

Deduplication compares the complete `src` attribute and all script attributes,
including query parameters, `data-allowed-prefixes`, `nonce`, and `integrity`.
Attribute-name case, attribute order, quote style, semicolon-terminated HTML
entity spellings, and boolean-attribute value spelling do not make otherwise
identical loaders different. The first occurrence supplies the emitted HTML and source map.
Different URLs or attribute values remain separate; collection never combines
Mastodon prefix lists or treats an entire domain as one script.

`keepEmbedScriptsInPlace: true` disables both relocation and deduplication,
retaining each script with its source embed after any required HTML reassembly.
Use it to preserve the loader placement used by earlier releases.
The default is `false`, and explicit non-boolean values throw during initial
setup. Use `true` when the caller needs independently reusable embed fragments
or manages loader placement itself. Collection is local to each `render()` /
`parse()` call and never carries a script registry through `env` or the
markdown-it instance. Separately rendered fragments joined into one page still
need page-level loader management; `renderInline()` is unchanged. Other core
plugins may append their own content after this plugin's collected scripts.

### Label span class name

- The label inside the figcaption (the `span` element used for the label) is generated by `p7d-markdown-it-p-captions`, not by this plugin. By default the class name is formed by combining `classPrefix` with the mark name, producing names such as `f-img-label`, `f-video-label`, `f-blockquote-label`, and `f-slide-label`.
- With either `@peaceroad/markdown-it-attrs` or `markdown-it-attrs`, use `![alt](a.png){#photo} {.wide #gallery}` to put the ID `photo` on the image and the class `wide` and ID `gallery` on the figure. Caption paragraph attributes stay on `figcaption`.
- While the host's `curly_attributes` rule is enabled, it owns syntax and filtering. A suffix left visible by that rule stays literal and can prevent figure wrapping. Use one group per target. See [Code block](#code-block) for fence attribute placement.
- Without an active attrs rule, `styleProcess` controls parsing of a trailing `{...}` block from the last text token of an image-only paragraph in this plugin's own scanner. Multiple groups remain literal in this mode. It supports simple `.class`, `#id`, bare attributes, and quoted `key="value with spaces"` / `key='value with spaces'` pairs. It is still a narrow fallback parser, not full `markdown-it-attrs` parity, and attributes already attached to paragraph tokens by `markdown-it-attrs` are still forwarded.
- Attribute forwarding is not sanitization. If you render untrusted Markdown, keep using an HTML sanitizer or a trusted-host policy appropriate for your application; this plugin only decides which already-parsed or narrowly parsed attributes move onto `<figure>`.
- Attributes attached to caption paragraphs stay on the converted `<figcaption>` token after paragraph-to-figcaption conversion.

## Behavior Customization

### Styles

- Set `allIframeTypeFigureClassName: 'f-embed'` (recommended) to force a single CSS class across `<iframe>` and social-embed figures so they can share styles, ensuring every embed wrapper shares the same predictable class name.
- `figureClassThatWrapsIframeTypeBlockquote`: override the class used when recognized blockquote-based embeds (Twitter/X, Mastodon, Bluesky, Instagram, Threads) are wrapped.
- `figureClassThatWrapsSlides`: override the class assigned when a caption paragraph uses the `Slide.` label.
- `classPrefix` (default `f`) controls the CSS namespace for generated default classes (`f-img`, `f-table`, etc.) so you can align with existing styles. Explicit wrapper-class overrides remain independent.
- Wrapper/class-prefix options are trimmed during setup; whitespace-only values fall back to the default class for that option.

### Wrapping without captions

- `imageOnlyParagraphWithoutCaption`: turn valid image-only paragraphs into `<figure>` elements even when no caption paragraph/auto caption is present. This includes single-image paragraphs and, when `multipleImages` is enabled, multi-image paragraphs that receive classes such as `f-img-horizontal`, `f-img-vertical`, or `f-img-multiple`. This is independent of automatic detection.
- `oneImageWithoutCaption`: legacy alias for `imageOnlyParagraphWithoutCaption`. When both are provided, `imageOnlyParagraphWithoutCaption` wins.
- `videoWithoutCaption`, `audioWithoutCaption`, `iframeWithoutCaption`, `iframeTypeBlockquoteWithoutCaption`: wrap the respective media blocks without caption.

### Embed script placement

- `keepEmbedScriptsInPlace` (default `false`): set to `true` to keep each recognized social embed loader at its original position and preserve duplicate occurrences. The default collects identical loaders at the end of the current render. See [Social embed scripts](#social-embed-scripts) for collection boundaries and attribute matching.

### Caption text helpers (integrated with `p7d-markdown-it-p-captions`)

`p7d-markdown-it-p-captions` owns caption parsing and figcaption rendering for
the options below. This plugin normalizes the values that also affect figure
selection, numbering, or final wrapper-class integration before passing the
shared option state to p-captions:

- `strongFilename` / `dquoteFilename`: pull out filenames from captions using `**filename**` or `"filename"` syntax and wrap them in `<strong class="f-*-filename">`.
- `jointSpaceUseHalfWidth`: replace full-width space between Japanese labels and caption body with half-width space.
- `bLabel` / `strongLabel`: emphasize the label span itself.
- `removeUnnumberedLabel`: drop the leading label entirely when no label number is present. Use `removeUnnumberedLabelExceptMarks` to keep specific labels (e.g., `['blockquote']` keeps `Quote. `).
- `removeMarkNameInCaptionClass`: replace `.f-img-label` / `.f-table-label` with the generic `.f-label`.
- `wrapCaptionBody`: wrap the non-label caption text in a span element.
- `hasNumClass`: add a class attribute to a label span when the source caption has a label number. For compatibility with the pre-shared-engine pipeline, numbers generated by this figure plugin do not retroactively add `label-has-num`.
- `labelClassFollowsFigure`: mirror the final resolved `<figure>` class onto the `figcaption` spans (`f-embed-label`, `f-embed-label-joint`, `f-embed-body`, etc.) when you want captions styled alongside the wrapper. Caption-driven slide classes are resolved before span construction, including custom `figureClassThatWrapsSlides` values.
- `figureToLabelClassMap`: extend `labelClassFollowsFigure` by mapping specific final figure classes (e.g., `f-embed` or `f-slide`) to custom caption label classes such as `caption-embed caption-social` for fine-grained control. When this map is provided and `labelClassFollowsFigure` is not set explicitly, figure-following mode is enabled automatically.
- `labelPrefixMarker`: allow a leading marker before labels (string or array, e.g., `*Figure. ...`). Arrays are limited to two markers; extras are ignored.
- `allowLabelPrefixMarkerWithoutLabel`: accept marker-only caption paragraphs when set to `true`. With a marker array, the first marker applies before a figure and the second after it.
- `languages`: optional available caption-recognition catalogs delegated to `p7d-markdown-it-p-captions` (default: `['en', 'ja']`). Most users can leave this unset. Set it only when you want to restrict or extend which labels can be recognized (for example English `Figure.` and Japanese `図　`) and which catalogs are available for generated fallback labels. It is separate from the active locale used to choose among those available catalogs.
- Automatic image-label fallback text and punctuation (`Figure. `, `図　`, etc.) are generated from `p7d-markdown-it-p-captions` locale metadata, not from a local hardcoded map in this plugin.
- Generated fallback label tie-break is resolved lazily, at most once per render, when an image actually needs an unlabeled fallback. Prefer passing the active locale through `env.locale` or `env.preferredLocales`. Compatibility fallbacks are `preferredLanguages`, `env.preferredLanguages`, `env.lang`, and `env.language`. If none of those selects an available catalog, this plugin finally uses a cheap document-script heuristic that skips a leading hyphen-fenced frontmatter block (`---` or longer, spaces allowed before newline), then falls back to the raw `languages` order. This tie-break only affects generated fallback labels; it does not change the caption-recognition dictionaries selected by `languages`. Compatibility note: for generated fallback labels, `env.locale` / `env.preferredLocales` intentionally take precedence over the legacy `preferredLanguages` option so a shared `md` instance can render different documents with different active locales. Laziness is based on the final image token stream rather than raw `![` source text, so image tokens inserted by an earlier core rule receive the same locale behavior.

## Figure annotations and local notes

The `notes` feature is disabled by default and accepts only this structured
option shape:

```js
{
  notes: {
    enabled: false,
    annotations: true,
    unreferencedLocalNotes: true,
    referencedLocalNotes: true,
  },
}
```

All supplied fields must be actual booleans. Unknown keys and values such as
`"false"` throw during the first plugin setup. `notes.enabled: false` prevents
the notes catalog and block/inline rules from being constructed; the three
subfeatures are considered only when the parent feature is enabled.

Recognition catalogs use the existing top-level `languages` option. The
built-in catalogs are English and Japanese. Input labels are normalized to
language-independent roles, while the exact source label and joint remain
visible in the output.

### Annotations

Annotations apply only to image and table figures and use independent paragraphs
directly after the target sidecar group. A joint such as `:` / `：` or `.` / `。`
is required, except for the `©` prefix. Consecutive recognized annotation
paragraphs belong to the same figure in source order, so a source, credit, and
rights statement can coexist. The first non-annotation block ends the group.

Built-in Japanese labels:

- `source`: `出典`, `引用元`, `データ`, `データ出典`, `データ引用`, `転載`, `転載元`
- `credit`: `クレジット`, `提供`, `提供元`
- `rights`: `著作権`, `ライセンス`, and the language-independent `©` prefix

Built-in English labels:

- `source`: `Source`, `Quoted from`, `Data source`, `Reprinted from`, `Reproduced from`
- `credit`: `Credit`, `Courtesy of`, `Provided by`
- `rights`: `Copyright`, `License`, and `©`

The compact Japanese `データ：` form is accepted as a source annotation;
`データ出典：` remains the clearer authoring form. General `参考` / `参照`
vocabulary is intentionally not recognized in this initial contract.

Output uses dedicated token types which render as paragraphs with stable
classes such as `f-annotation`, `f-source`, `f-credit`, `f-rights`, and
`f-annotation-label`. A following source annotation is not reinterpreted as a
document-level semantic container. When a caption follows the target, the
annotation is placed after its caption content inside the final `figcaption`;
otherwise it remains a direct figure child after the target and local notes.
If a label such as `クレジット：` is also enabled by a document-level semantic
container plugin, direct adjacency to an eligible figure gives ownership to
this plugin. Use that plugin's explicit HR-sandwiched form when a document-level
container must begin immediately after a figure.

### Unreferenced figure and table notes

An unreferenced local note describes the whole target and creates no automatic
number, ID, reference, or backlink:

```md
図注：値はすべて税込みです。
```

```md
- 表注1：空欄は未回答です。
- 表注2：値は四捨五入しています。
```

Use a paragraph when one note applies to the whole target and a bullet list when
there are several. A one-item bullet list is accepted, but the paragraph form is
the clearer authoring recommendation for one note. Nested or multi-block list
items are not note syntax. Neither form creates reference links.

Japanese openers are `図注` and `表注`. English openers are `Figure note`,
`Figure notes`, `Table note`, and `Table notes`. An optional manual suffix is
one or more decimal digits or uppercase ASCII letters; it remains source text
and is not interpreted as an automatic sequence. The suffix may directly follow
the opener, or follow one or more ASCII spaces. Thus, natural English list items
such as `- Table note 1: Provisional value.` are accepted.

The result is placed in `aside.f-local-notes` with `f-img-notes` or
`f-table-notes`. A post-target caption follows the local-note container.

### Referenced table notes

Referenced local notes are initially table-only. A marker inside the table or
its caption uses a source label beginning with `tn-` or `table-`. End the table
with a blank line; the consecutive one-line definitions that follow form the
table-local group, with no blank lines between definitions. No empty `表注：` /
`Table notes:` opener is written:

```md
| Item | Value |
| --- | ---: |
| A[^tn-a] | 10 |

[^tn-a]: Provisional value.
```

Source labels are local to the owning table. Visible numbers, document-unique
IDs, and backlinks are generated independently from normal footnotes. The
table and its adjacent caption share that local scope; repeated-reference IDs
follow their rendered source order, including a caption placed before the table.
Markers inside a link label or an image description stay in the text. They
do not create note links or count toward the backlinks.
Definitions precede a post-target caption so the sidecar order remains target,
local notes, caption, then annotation. The generated `aside` label follows
`env.locale` / `env.preferredLocales` when available and otherwise falls back to
the first configured recognition language. The plugin imports only
`@peaceroad/markdown-it-footnote-here/note-grammar.js` and does not register
footnote-here automatically. Both plugin installation orders are supported.

The blank line is required by Markdown's table grammar; without it, a definition
line can be parsed as another table row before this plugin sees it. The first
release accepts one definition per source line. A `tn-` / `table-` definition
that is not directly after an eligible table is not claimed merely because of
its prefix. Once an adjacent group is claimed, duplicate definitions or other
invalid ownership remain visible instead of falling through to a normal footnote
definition. Diagnostics are appended to
`env.figureNotesDiagnostics` with codes such as `duplicate-definition`,
`undefined-reference`, `unreferenced-definition`, and
`scope-outside-reference`. The library does not log them to the console.

## Basic Usage

```js
import mdit from 'markdown-it'
import mditFigureWithPCaption from '@peaceroad/markdown-it-figure-with-p-caption'
import mditRendererFence from '@peaceroad/markdown-it-renderer-fence' // optional but keeps fences aligned with samples

const md = mdit({ html: true, langPrefix: 'language-', })
  .use(mditFigureWithPCaption)
  .use(mditRendererFence)

console.log(md.render('Figure. A Cat.\n\n![A cat](cat.jpg)'))
// <figure class="f-img">
// <figcaption><span class="f-img-label">Figure<span class="f-img-label-joint">.</span></span> A Cat.</figcaption>
// <img src="cat.jpg" alt="A cat">
// </figure>
```

### Recommended options

The canonical practical baseline is kept in the project README under
[Recommended options](../README.md#recommended-options), where it remains
visible to new users and is less likely to drift from the quick-start example.

That configuration enables captionless media wrapping, gives iframe-like
embeds one predictable class, and enables image/table numbering with automatic
Chapter/Appendix scope recognition.
`removeUnnumberedLabel` is shown separately because it removes labels for every
caption that still lacks a number. Use `removeUnnumberedLabelExceptMarks` when
specific unnumbered labels, such as `Quote.` / `Source.`, must remain visible.

For automatic numbering, chapter/appendix scopes, and the public integration
API, see [Automatic numbering and integration API](numbering.md). For the
complete input/output samples, see
[Complete conversion and option examples](examples.md).
