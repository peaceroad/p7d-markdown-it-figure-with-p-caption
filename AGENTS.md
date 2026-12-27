# AGENTS notes for `p7d-markdown-it-figure-with-p-caption`

## 1. Scope
- Wrap media/table/code/blockquote blocks in `<figure>` and convert adjacent caption paragraphs to `<figcaption>`.
- Delegate caption label parsing/numbering to `p7d-markdown-it-p-captions`; this plugin focuses on detection, wrapping, and figure-level classes.
- Preserve markdown-it-attrs metadata and renderer-specific styling hooks.
- Publish untranspiled ESM directly from `src/`. Keep `index.js` and `caption-numbering.js` at the root as public entry points. The default export forwards to `src/figure-with-caption.js`. Keep the named numbering exports independent of the plugin entry point and treat `src/` paths as internal.

## 2. Core Pipeline
- Registers the `figure_with_caption` core rule before `replacements` (after markdown-it-attrs has decorated paragraphs).
- Repeated `.use(mditFigureWithPCaption)` calls on one markdown-it instance are ignored before later options are validated. Initial setup validates/registers before setting the sentinel, so an invalid first call leaves the instance reusable; use separate instances for different successful option sets.
- The core rule analyzes the original token array without structural mutation, builds nested figure plans across `blockquote`, `list_item`, and `dd` boundaries, applies validated semantic decisions, then rebuilds the block-token sequence once.
- Balanced open/close indexes are built lazily only when a block/container candidate needs them. Malformed or unbalanced candidate ranges fail closed.
- Skip hidden paragraphs in tight lists and the first paragraph immediately after `list_item_open` before either label analysis or marker-only fallback. Rejected paragraphs keep their text and consume no number.
- Reject hidden paragraphs, unsupported image content and incomplete ranges before pairing or consuming captions. A rejected target must leave the original caption tokens in place.
- Unbalanced block-container token ranges fail closed instead of wrapping a lone open token.
- When advanced numbering uses heading scopes, only configured top-level headings update the render-local scope state. Recursive container planners inherit that state but do not create nested heading scopes.
- After a captioned blockquote, its nested plan must end at that blockquote's close token so following top-level headings remain visible to the top-level scope planner.

## 3. Detection Inputs
- Block tokens: `table_open`, `pre_open`, `blockquote_open` via `detectCheckTypeOpen`.
- During figure planning, call the active fence rule's `resolveTag(token)` (renderer-fence 0.12.0+) only when an adjacent paragraph is eligible and still available. Share the result between both sides of that fence. Pass the original token after attrs so consumed or filtered groups stay consumed. Use `code` / `samp` for caption pairing, wrapper classes and numbering. Leave language settings and tag overrides to the renderer. Never render early or infer renderer installation from a core rule name.
- Without a resolved tag, keep the language-only fallback for standard and older renderers. `samp`, `shell` and `console` select `pre-samp` and other languages select `pre-code`.
- Leave attribute placement to the active renderer. Since renderer-fence 0.11.0, general attributes default to `pre` and language classes stay on `code` or `samp`. The renderer's `fenceAttrsOnPre` controls its own output.
- HTML blocks: `video`, `audio`, `iframe`, `blockquote`, and `div` wrappers that contain an `<iframe>`; tag detection is case-insensitive. Social blockquotes (Twitter/Mastodon/etc.) are treated as iframe-type embeds only when known embed class patterns match.
- Known video iframe hosts include `www.youtube.com`, `youtube.com`, `www.youtube-nocookie.com`, `youtube-nocookie.com`, and `player.vimeo.com`; known video iframes can be captionlessly wrapped by `videoWithoutCaption`.
- An unknown iframe can still accept an explicit `Video.` / `動画` caption through the existing iframe caption-mark path. Its wrapper remains `f-iframe`; do not promote it to a known video wrapper based on caption text alone.
- Provider-specific HTML knowledge is kept under `src/embeds/` (`providers.js` registry, `detect.js` detector, and `scripts.js` loader analysis/collection) so `src/figure-with-caption.js` only consumes detection results and wrapper policy.
- Image paragraphs: inline children that start with an `image` and meet the image-only rules below.

## 3a. Social Embed Scripts
- Known social blockquotes include both `twitter-tweet` and `twitter-video`. Blank-line-split embeds are recovered only from complete, consecutive paragraph fragments followed by an adjacent empty script; preserve raw content and valid source-map gaps. Caption pairing uses the complete source range before loader collection.
- `keepEmbedScriptsInPlace` is a strict boolean, default `false`. The default collects eligible loaders at the end of each render's block-token sequence, outside figures and Markdown containers, even without figure wrapping. `true` preserves per-embed loaders and duplicates after any required HTML reassembly. No registry persists in `env` or the markdown-it instance; separately rendered fragments need host-level loader management.
- Collect only complete empty external classic scripts on the provider's configured hosts; Mastodon requires the origin of `data-embed-url`. Leave unknown/standalone/legacy-iframe scripts, inline bodies, modules, event handlers, malformed attributes, and ambiguous HTML in place. Closing-tag spellings inside quoted attributes, raw-text or inert elements, and declarations must fail closed so tag-like source content cannot become an active loader.
- Deduplicate by the complete `src` and every script attribute, preserving the first occurrence's HTML, source map, and loader order. Normalize attribute names/order, semicolon-terminated HTML entities, and boolean-attribute values for comparison; do not apply Markdown backslash unescaping or merge different Mastodon prefix lists.
- Loader extraction remains a pure analysis decision. Apply the prepared HTML once, emit distinct root-level `html_block` tokens for retained loaders, and append them through the same structural rebuild. Other core plugins may append content afterward.

## 4. Image Paragraph Rules
- A valid image-only paragraph can include:
  - one or more `image` tokens,
  - spaces (`text` tokens of only ASCII spaces),
  - softbreaks (for vertical layouts),
  - and an optional trailing `{.class #id}` block in the last text token.
- Any other text content invalidates wrapping (prevents accidental figures when text follows images).
- Multi-image wrapping uses `multipleImages` and sets the figure class suffix:
  - `-horizontal` (spaces only), `-vertical` (softbreak only), or `-multiple` (mixed).
- Trailing `{...}` attrs from inline text are parsed only when `styleProcess` is enabled and the host's `curly_attributes` rule is inactive; parsed attrs are forwarded to the `<figure>`. The fallback parser supports simple `.class`, `#id`, bare attrs, and quoted `key="value with spaces"` / `key='value with spaces'` pairs.
- Attribute forwarding and the `styleProcess` fallback parser are not sanitizers. Keep untrusted-input sanitization as a host/application responsibility; this plugin only preserves or moves attributes.
- The trailing `{...}` text is removed only after a successful attr parse; failed parses leave the original text untouched and do not satisfy image-only wrapping.
- Image paragraph attrs already materialized on tokens by `markdown-it-attrs` are forwarded to `<figure>` regardless of `styleProcess`.
- `imageOnlyParagraphWithoutCaption` is the canonical captionless image wrapping option. `oneImageWithoutCaption` remains a legacy alias; when both are set, `imageOnlyParagraphWithoutCaption` wins. Multi-image image-only paragraphs keep their layout class suffixes (`-horizontal`, `-vertical`, `-multiple`) when wrapped captionlessly.

## 4a. Experimental Image Options
- `multipleImageCaptions` and `imageLink` default to false and work independently. Neither enables captionless wrapping.
- `src/images/groups.js` uses one source attribute throughout a group. Subfigures require a paragraph caption and unnumbered labels on every image. Only the parent participates in numbering. For combined captions, reject later explicit numbers and partial groups. If only the first image supplies text, keep a shared caption. Keep `data-f-img-position` independent of localized text.
- `src/images/links.js` queues original image tokens in inline order. Keep `figure_image_link` after `text_join` and renderer-image so links use the final src and alt. Skip inlines that gained links or raw HTML, and rebuild each changed inline once.
- For empty alt, prefer individual caption targets. Check shared caption children after label removal. Skip the link when no name remains. Reserve existing token IDs lazily and reset generated IDs and `env.figureImageDiagnostics` per render.

## 5. Caption Pairing & Auto Caption
- Adjacent and generated captions use p-captions' `analyzeCaptionParagraph()` during planning and `applyCaptionParagraph()` during semantic application. The final caption-driven wrapper class is resolved before p-captions constructs mirrored label/body span classes.
- Keep a single context per candidate for analysis and application. Use `captionDecision.mark` to finalize `captionName` and resolve the wrapper class before label mirroring. A global iframe class takes priority over slide-specific styling.
- `labelPrefixMarker` (optional) strips a prefix marker before a label; `allowLabelPrefixMarkerWithoutLabel` allows marker-only captions.
- Caption regex resolution is language-aware via p-captions helper state (`getMarkRegStateForLanguages`); image auto-caption reuse goes through p-captions' pure `analyzeCaptionStart(...preferredMark:'img')` helper.
- A render can select fallback via parsed `caption.source` (alt/title) and override the enabled img/table targets via `caption.label.number`. Leave setup options and other renders unchanged.
- Auto caption for images runs only when no caption paragraph exists:
  - uses labeled `alt` or `title` text recognized by p-captions,
  - or fallback labels (`autoAltCaption` / `autoTitleCaption`) with language-aware generated-label defaults from p-captions.
  - string fallback labels are treated as p-captions-recognizable label stems; invalid strings fail during plugin setup. Fallback values are limited to `false`/`null`, `true`, or a recognized string label. Default joints/spaces are added unless the string already ends with a recognized joint; a trailing full-width joint space (`U+3000`) is preserved rather than duplicated.
  - empty `alt` / `title` values do not synthesize label-only captions.
- `languages` remains the optional available caption-catalog/recognition-dictionary list delegated to p-captions; default `['en', 'ja']` is enough for normal English/Japanese use. It is not the active locale.
- Generated fallback tie-break order is an active-locale concern and is resolved lazily at most once per render, when an actual image token needs an unlabeled fallback. Canonical runtime inputs are `env.locale` and `env.preferredLocales`; compatibility fallbacks are `preferredLanguages`, `env.preferredLanguages`, `env.lang`, and `env.language`. The cheap document-script heuristic remains the last fallback before raw `languages` order. `env.locale` / `env.preferredLocales` intentionally override legacy `preferredLanguages` for generated fallback labels.
- Resolve labelled text and fallback for alt before trying title. An eligible alt fallback takes precedence over a labelled title.
- `autoCaptionInlineMarkdown` defaults to false. Use restricted inline rules for generated captions only. Keep Markdown links, images and autolinks disabled, respect the host HTML setting, and never reparse decoded attributes as markup. Use the original title spelling when verifiable, otherwise keep the caption plain.
- Consumed `alt`/`title` attributes are cleared to avoid duplicate captions in downstream renderers.
- Auto-caption source attributes and image-only separator/attribute text are mutated only after wrapping is confirmed; rejected candidates and tight-list paragraphs preserve baseline output.

## 6. Numbering Integration
- p-captions owns number resolution and label mutation through `createCaptionNumberingPolicy` / `createCaptionNumberingRuntime`; this plugin supplies the enabled marks and optional scope context. Do not reintroduce post-hoc label-span scanning.
- Validate the scope and render overrides even when no captions occur. Capture each decision's scope before advancing to later headings. Allocate the counter runtime on the first accepted decision when numbering is enabled and share it only within that render.
- `autoLabelNumberSets` accepts strict user-facing marks `img`, `table`, `code` / `pre-code`, `samp` / `pre-samp`, and `video`; p-captions owns alias normalization. Unknown/non-string/empty entries and explicit `undefined` / `null` fail initial setup. `[]` explicitly disables numbering. `autoLabelNumber: true` remains only the img/table shorthand, and an explicit sets property wins.
- Enabled checks use canonical `captionDecision.mark`, not wrapper classes or counter series. `removeUnnumberedLabelExceptMarks` is also compared by canonical decision mark after code/samp alias normalization.
- The stable policy supplies a semantic `getCounterKey`: `img -> figure`, `pre-code -> listing`, `video -> video`, `table -> table`; `pre-samp` joins `figure` when its exact source label is also an active img label, joins `listing` when also a pre-code label, otherwise uses `samp`. Exact overlap checks call p-captions' cached `isCaptionLabelForMark` only for enabled pre-samp decisions.
- Shared series advance only for enabled marks. Enabling img alone does not let a samp `図` advance the figure counter, and enabling samp alone does not let an image advance it. Manual exact decimals synchronize all enabled marks sharing the same counter key and scope key; compound/alphanumeric values are preserved without seeding an incompatible sequence.
- Numbered marks use automatic Chapter/Appendix scope by default: parsed `env.frontmatter.title` plus top-level H1 headings, `.` separator, and repeated-scope continuation. `autoLabelNumberPolicy` customizes this behavior but does not enable marks; `scope: 'document'` (or explicit policy `null`) opts out to document-wide decimal counters, while scope objects can select sources, heading levels, and repeat behavior.
- Advanced numbering passes normalized context on every caption, including the unscoped form with `scopeKey`, `sequenceKey` set to `null`. `repeatScope: continue` uses semantic `scopeKey` as the counter partition; `reset` allocates a new finite render-local `sequenceKey` per occurrence.
- Heading/frontmatter scope recognition adds Chapter/Appendix/Japanese marker vocabulary, but delegates the suffix boundary to p-captions' `isCaptionLabelBoundary`. Visible heading prefixes are bounded and assembled conservatively from inline children; ambiguous token continuations, including formatted text attached immediately after a half-width joint, fail closed.
- Canonical initial metadata is per-render `env.frontmatter.title`. Parsed frontmatter may override the render through the `caption.label.scope` and `caption.label.separator` fields (dotted keys or nested mappings), the legacy nested `env.frontmatter['figure-caption-numbering']` object, or the exact legacy dotted keys `figure-caption-numbering.scope` / `figure-caption-numbering.separator`: `scope` is `auto` or `document`, and `separator` is `.` or `-`. Nested and dotted forms may supply different fields, but duplicate definitions of one field throw. Abbreviated aliases remain unsupported. Unknown nested properties and invalid values throw before caption mutation.
- Render-level `env.figureCaptionNumbering` takes precedence over parsed frontmatter; its `scope` accepts `auto`, `document`, or a validated fixed scope object, and its optional `separator` overrides the setup default for that render. `document` fixes the render to the unscoped per-series context so later headings cannot re-enable chapter/appendix prefixes.
- Existing raw `front_matter` tokens require the explicit `resolveFrontmatterTitle` adapter; the plugin neither registers a frontmatter rule nor parses YAML. The parsed frontmatter override is available only when the host supplies the parsed object in `env`.
- The public `caption-numbering.js` subpath exposes only opaque policy normalization, an immutable scope timeline, the semantic counter-key resolver, and the scope-aware number codec. These APIs reuse the same modules as the renderer but never expose candidate detection, wrapping, or token mutation. Policies and numbering contexts are branded/frozen; do not replace them with look-alike objects or duplicate their hidden state in consumers.
- `createFigureCaptionScopeTimeline` is a batch-analysis API for source editors. Call it with the real post-inline `StateCore`; it must not mutate state/tokens/children. Its top-level-heading scan mirrors the renderer planner's container exclusion, and recognized headings without a valid source map set `hasUnmappableBoundaries` so source editors can fail closed.
- `captionDecision` remains source-only. Generated numbers never overwrite its `number` / `hasExplicitNumber` fields.
- All policy callbacks, explicit overrides, and generated-number validation complete before p-captions mutates tokens; counter commit follows successful label construction. Callback external side effects are outside rollback guarantees, so callbacks must be pure and synchronous.
- Reject p-captions' `setFigureNumber` at setup. This plugin owns numbering through `autoLabelNumber` / `autoLabelNumberSets`; enabling both systems can duplicate labels and resets p-captions counters because helper calls are figure-local.

## 7. Figure Tokens, Classes, and Attrs
- Figure-plan preparation creates `figure_open` / `figure_close` and forwards:
  - figure class names (prefix + type, or iframe overrides),
  - paragraph attributes and eligible trailing attributes from image-only paragraphs. Attributes attached directly to `img` stay on that image.
- Wrapper/class-prefix options are trimmed during setup; whitespace-only overrides fall back to the default class for that option.
- Caption paragraph attrs remain on the converted `figcaption` token (not moved onto `figure`).
- Set `figcaption` levels from the enclosing `figure`, before accounting for the extra level of its target. Keep a trailing caption's annotations one level inside it. Test token depth inside nested blockquotes as well as rendered HTML.
- `figure_open` / `figure_close` inherit `.map` from the wrapped source-line range to improve VS Code click/scroll sync.
- Wrapper map propagation accepts only non-negative safe-integer source ranges; malformed third-party maps are ignored instead of being copied onto synthetic figure tokens.
- Preserve the original target-token references and treat upstream `token.meta` as opaque. In particular, markdown-it 15 reference images may carry a null-prototype `meta` object with `meta.label`; figure planning/rebuilding must not clone it into a plain object or discard it.
- `figure_open` / `figure_close` are block-level tokens, but this plugin still does not install renderer rules. The plan emitter inserts a distinct empty text token immediately after `figure_open` so markdown-it's default renderer emits the opening-tag newline without adding a blank line; image paragraph replacement still inserts an explicit newline before `figure_close`.
- `labelClassFollowsFigure` and `figureToLabelClassMap` use the final wrapper class. For slide captions, resolve `figureClassThatWrapsSlides` before p-captions builds mirrored span classes; map keys therefore use `f-slide` (or the custom final slide class), not the preliminary `f-iframe` class.

## 7a. Figure Annotations and Local Notes
- `notes` is a strict, default-disabled structured option. When disabled, do not build notes catalogs or register the referenced-note block/inline rules.
- Notes recognition uses the existing top-level `languages` dictionaries. Keep locale data under `src/notes/locales/`, canonical roles language-neutral, source labels visible, and generated/runtime state outside the catalogs.
- Annotation roles are `source`, `credit`, and `rights`. General `参考` / `参照` vocabulary is intentionally excluded from the initial contract. Annotations and unreferenced local notes apply only to image/table targets and require adjacent, joint-delimited sidecar paragraphs. Consecutive recognized annotations belong to one figure in source order; the first non-annotation block ends the group.
- `図注` / `表注` and `Figure note(s)` / `Table note(s)` are target-local notes, not captions or document footnotes. Manual decimal/uppercase suffixes have no fixed length cap and may follow ASCII spaces; they remain source text and never seed a counter. Multiple whole-target notes use a flat bullet list, not an ordered, nested, or multi-block list.
- Referenced table notes use consecutive one-line `tn-` / `table-` definitions after the blank line that terminates a table, without an empty group opener or blank lines between definitions. The early block rule claims a group only when the previous parsed block closes a table; definitions elsewhere are not reserved by prefix alone. They reuse only `@peaceroad/markdown-it-footnote-here/note-grammar.js`; never activate or import footnote-here numbering, tokens, IDs, renderers, or locale runtime.
- Local references are candidate inline tokens until the figure plan resolves them inside the owning table or its adjacent caption. Repeated-reference IDs follow rendered source order, including pre-captions. Scope-outside references render their original marker. Invalid explicit groups stay visible and must not fall through to ordinary footnote definitions.
- Let markdown-it balance brackets in silent inline probes. Keep local note markers in link labels and image descriptions as text. Test ordinary references on both sides for consecutive IDs and matching backlinks with both footnote-here orders.
- Successful annotations use dedicated token types even though they render as `<p>`, preventing later semantic-container rules from claiming the same paragraphs. Keep integration tests for both semantic-container and footnote-here installation orders.
- Child order is target, local notes, then a post-caption; annotations follow the target/local notes when there is no post-caption and follow caption content inside a post `figcaption`. Caption-only output remains unchanged.
- `env.figureNotesDiagnostics` is render-local, reused-env safe, and silent by default. IDs and backlinks for referenced local notes are document-unique but independent from normal footnote sequences.

## 8. Performance Notes
- Regex caches reduce repeated allocations; `htmlRegCache` is module-level and `cleanCaptionRegCache` is instance-scoped on `opt` to avoid cross-instance leakage.
- HTML detection uses case-insensitive tag hints before regex checks and skips regex when no target tag hint exists in the block.
- HTML detection keeps newline/script normalization pending until the block is validated as a supported embed, so rejected HTML candidates remain untouched. Strict tag hints do not confuse custom tags such as `<iframe-widget>` or `<video-player>` with supported HTML elements.
- Social embed blockquotes are matched by class-token membership, so extra classes on the provider blockquote do not block detection.
- Social loader analysis skips entity replacement for values without `&` and newline-offset scans when no valid source map exists. Keep terminal whitespace trimming linear, and apply already-prepared collection content without reconstructing discarded HTML.
- `detectHtmlFigureCandidate` has an early non-target tag guard (`video/audio/iframe/blockquote/div`) before expensive checks.
- `htmlWrapWithoutCaption` options are precomputed once and reused in HTML detection.
- Generated fallback locale resolution is skipped unless auto alt/title fallback is enabled, multiple languages are active, and a valid image candidate actually needs fallback text. Resolve from the final token stream, not a raw `![` source hint, so image tokens injected by earlier core rules are handled correctly. The document-script fallback scans the original normalized source from a frontmatter-skipping offset; do not slice/copy the remaining document merely to inspect its bounded prefix.
- Setup normalizes `languages` and compatibility `preferredLanguages` once; render-time fallback ordering reuses those arrays directly and only inspects `env` / source when it must derive a tie-break.
- Keep render-specific generated-label language order on per-render caption state rather than cloning the full option object. This lets p-captions reuse its normalized-option WeakMap entry across renders.
- Numbering-disabled renders allocate no numbering runtime. When no marks are enabled and the policy is omitted/`undefined`, setup also skips default-scope policy normalization; explicitly supplied policies are still validated. Scope catalogs and heading-prefix scans are used only when automatic/advanced numbering enables the corresponding source.
- The renderer keeps the streaming scope runtime and does not build the public immutable timeline. Timeline allocation and its full token scan are paid only by explicit API consumers such as source editors.
- The exact-label matcher table is built with the cached language state, but render-time overlap lookup occurs only for numbered `pre-samp` captions. Do not rescan the catalog or compile regexes per caption.
- Heading-scope guards are precomputed per planning range. The planner advances in the original index space and never rescans generated wrapper tokens.
- ASCII `Chapter` / `Appendix` prefix checks compare character codes case-insensitively instead of allocating lowercase substrings for every candidate heading.
- Raw frontmatter resolution checks only the initial token, matching frontmatter's document-start grammar instead of scanning ordinary paragraph tokens.
- Default numbering no longer scans already-created label spans; p-captions resolves and applies the number during label-token construction.
- Alt text aggregation avoids temporary arrays; auto-caption fallback does not keep a second per-mark locale cache because p-captions already caches locale metadata in `markRegState`.
- Figure-plan preparation uses module-level token/attribute helpers and must create distinct padding/newline tokens for every figure; do not reuse one token object across multiple output positions.
- Caption, annotation, local-note, auto-caption, and social-embed structural changes are represented in the plan and emitted in final order rather than moved with block-array `splice()` calls. Inline-child label decoration may still use a small local `splice()` because it does not shift the document token tail.
- p-captions' pure `analyzeCaptionParagraph()` and validated `applyCaptionParagraph()` are used as intended: decisions are collected against the unchanged original token array, applied in renderer traversal order, and only then followed by one structural rebuild. Keep this contract version-neutral when dependency-only releases preserve the API.
- Rebuilding writes the emitted token references back into the existing `state.tokens` object and truncates it, preserving array identity for surrounding core rules while keeping block-token work linear. No-op documents allocate no output array, and balanced close indexes stay lazy on image/plain-text paths.

## 9. Tests
- Core fixtures under `test/*.txt` feed `test/test.js` (`npm run test:core`); responsibility-specific fixtures are loaded by their own suites.
- Social embed recovery and loader collection live in `test/test-embeds.js` (`npm run test:embeds`), with reviewable fixtures in `test/examples-embeds.txt` and `test/examples-embed-script-collection.txt`. Cover split blank lines, captions, duplicate/different attributes, render reuse, source maps, raw-text/inert contexts, and malformed input. Retain provider domains and necessary HTML structure but use dummy text, IDs, and URL payloads; these tests must not fetch remote resources.
- Caption-numbering policy, scope, option-flow, code/samp, and video regressions live in `test/test-caption-numbering.js` (`npm run test:numbering`). Keep this suite named by stable responsibility rather than a release number.
- Reviewable notes render contracts live in the single `[Markdown]` / `[HTML]` fixture file `test/examples-figure-annotations-and-local-notes.txt`. Structural token/map checks, diagnostics, locale reuse, option validation, malformed streams, and plugin-order regressions remain in `test/test-notes.js`; `npm run test:notes` runs both layers.
- Executable README/docs pairs use fenced info strings such as `md {test id="..."}` and `html {test id="..."}`. `test/test-doc-examples.js` discovers them through `npm run test:docs`; keep setup names on a fixed allowlist and never evaluate documentation metadata as JavaScript.
- Each documentation test ID must have exactly one complete Markdown fence and one complete HTML fence. Leave abbreviated examples containing `...` unannotated rather than weakening exact comparison.
- The pure integration subpath is covered independently by `test/test-caption-numbering-api.js` (`npm run test:numbering-api`), including branding/freeze, non-mutation, scope boundaries, mapless headings, malformed nested-container fail-closed behavior, counter series, and the number codec.
- Keep image-only layout, attrs and rejection cases in core fixtures. Run `npm run test:images` for `test/test-images.js` coverage of subfigures, caption items, link targets, render reuse, and interactions with other core rules.
- Dedicated examples cover slide class overrides and label class mirroring.
- Test custom `sampLang` and `langPrefix`, both per-fence overrides, filtered groups, renderer replacement, highlighter-owned wrappers and independent code/terminal counters. Keep renderer-fence optional at runtime.
- `npm test` includes core, images, embeds, renderer numbering, numbering API, notes, documentation examples and `test:attrs`. Test one attrs implementation per parser, both orders, and the same host without figure. Check filtered output and make sure `styleProcess` cannot restore rejected attributes. Additional dependency-focused checks run from repository-controlled paths through `npm run test:p-captions`. `npm run test:all` includes those checks too.
- Advanced-numbering tests cover all scope catalog forms, ambiguous inline-token boundaries, heading levels/nesting, repeat continue/reset, explicit scoped synchronization, shared figure/listing samp sequences, parsed frontmatter auto/document and separator overrides, fixed env overrides, frontmatter adapters, render reuse, and pre-mutation failure behavior.
- Option/integration tests cover strict aliases and validation, invalid-first/retry and duplicate-use sentinel behavior, native fences and pre/code/samp token blocks, shared `図` / `リスト` series, raw/known/unknown video paths, captionless no-op counters, formatting options, and remove/except decision-mark filtering.
- markdown-it 15 compatibility tests must import constructors from the public package root rather than `markdown-it/lib/*`, preserve reference-image metadata through figure rebuilding, and cover both installation orders with `@peaceroad/markdown-it-renderer-image` because its core transform runs after `replacements`.
- Performance/robustness checks run via `npm run perf` (`test/performance/benchmark.js`) with render medians/p95, deep blockquote probes, and separate core timings for mixed embeds and many embed siblings in one HTML block.
- Consumer repos may not include upstream dependency test files under `node_modules`; keep integration checks in root-owned scripts/tests.
- Do not rely on durable tests under `node_modules`; treat those as ephemeral.

## 10. Documentation
- Keep `README.md` user-oriented: installation, quick start, representative image/table/code/samp/video/slide conversions, recommended options, and a short automatic-numbering setup must remain visible there.
- Keep exhaustive behavior and option contracts in `docs/reference.md`, numbering and integration-API details in `docs/numbering.md`, and complete samples in `docs/examples.md`. Each document owns its contents list; do not add a redundant `docs/README.md` or grow the root README back into the complete reference.
- Automatic numbering is opt-in, but recognized frontmatter/H1 scope is the default once numbering is enabled. State the `autoLabelNumber: false` default, automatic scope behavior, and the explicit document-wide opt-out in the root README.
- Ship `docs/` in the npm package and verify its contents with `npm pack --dry-run --json` whenever documentation paths change.

## 11. Future Work
- Investigate whether pooling selected plan records or wrapper-token construction measurably reduces GC churn on huge documents; never share one mutable token across output positions.
- Expand HTML tag caching with subtype hints (e.g., iframe + YouTube).
- Keep dense-sibling scaling probes at counts large enough to expose accidental quadratic regressions, and compare core-rule behavior separately when host load makes end-to-end timing noisy.
- Split `src/figure-with-caption.js` only along stable responsibility boundaries such as setup, detection and wrapping. Keep numbering helpers under `src/caption-numbering/` and preserve one-way dependencies.
- Explore an opt-in strategy for tight lists (temporary split/merge or diagnostics).
