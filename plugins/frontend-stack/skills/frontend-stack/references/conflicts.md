# Where the packs disagree

Each entry names the conflicting rules, where they come from, and the ruling
the stack applies. Rulings follow the precedence ladder in `../SKILL.md`.

## Motion: how much, and when

- **taste-classics** (`high-end-visual-design`, `stitch-design-taste`) pushes
  perpetual micro-motion, kinetic type, GSAP scroll hijacks and staggered
  reveals as part of a premium feel. **taste** `design-taste-frontend` v2 is
  calmer: two or three scroll scenes and one signature moment, no meaningless
  loops, reveals of 700-900 ms.
- **Emil** (`emil-design-eng`, `animate`) starts from "should this animate at
  all", keeps UI motion short (roughly 125-300 ms), never uses `ease-in` for UI,
  and treats motion as functional first.
- **Ruling:** in product UI (anything a user operates repeatedly), Emil wins:
  purposeful, short, interruptible, `ease-out`, respects
  `prefers-reduced-motion`. On a marketing page, taste may lead the hero and
  scroll storytelling (its scenes budget), but every interactive control (buttons, menus, dialogs,
  toasts) still follows Emil's timing rules.

## Motion library

- **taste** builds its big scroll scenes on GSAP ScrollTrigger; **UI UX Pro Max**
  ships GSAP presets (`--domain gsap`).
- **Emil** uses CSS transitions first and Motion (Framer Motion) springs, and
  warns that Motion's `x`/`y` shorthands run on the main thread.
- **Ruling:** CSS first. Use the library the project already has. Add GSAP only
  for scroll-driven storytelling on marketing pages; add Motion for springs and
  gestures in React. Never both in the same component.

## Fonts

- **taste** `design-taste-frontend` v2 takes the face from its dealt direction
  sheet and does not ban Inter (a brand-fixed face stays under `--keep`).
  **taste-classics** `high-end-visual-design` bans Inter, Roboto, Arial, Open Sans and Helvetica
  outright.
- **frontend-design** asks for distinctive type chosen for the subject.
- **UI UX Pro Max** font-pairing search can return Inter-based pairings.
- **Ruling:** brand / existing system first. For a fresh project, avoid Inter as
  an unconsidered default, but it is fine when the user asks, when the product
  is dense and neutral (admin, data tools), or when the project already uses
  it. The outright ban in `high-end-visual-design` only applies when that preset
  was explicitly chosen.

## Purple and gradients

- **taste** `design-taste-frontend` v2 fails violet/indigo colour and bans
  decorative gradients and gradient headline text.
- **taste-classics** `high-end-visual-design` "Ethereal Glass" archetype uses purple and
  emerald radial mesh gradients on OLED black.
- **Ruling:** taste v2's rule is the default. The preset's gradient look only
  applies when the user picked that preset or the brand is purple.

## Near-black grounds

- **taste** `design-taste-frontend` v2 allows pure black only when the palette
  calls for a stark two-tone; otherwise a tinted deep ground, not `#fff` on
  `#000`.
- **frontend-design** `frontend-design` lists neutral near-black `#0B0B0B`
  and `#111` standing in for black as template chrome. **Impeccable**
  `reference/new-work.md` derives neutrals from the chosen world's palette.
- **Ruling:** frontend-design's anti-template rule wins for a fresh world.
  Near-black is allowed when visibly tinted toward the approved brand hue,
  with a named color role and a reason tied to the scene. Neutral `#0B0B0B`,
  `#111` and automatic `zinc-950` are not a brand strategy. Pure black is
  allowed when the chosen world calls for it, as in photo- or video-led
  worlds (6 of the 15 sites first inspected for `reference-gallery.md` on 2026-10-12 use it this way). Existing tokens or explicit
  user color choices still win. This stops dark-tech defaults deciding identity.

## Centered hero

- **taste** `design-taste-frontend` v2 has no rule against the centered
  headline-plus-screenshot hero, but its draw avoids it and it warns when
  more than 72% of a page is centered (`references/tells.md`).
- **Observed:** 8 of the 15 sites first inspected for `reference-gallery.md` on 2026-10-12 (OpenRouter,
  Cloudflare, Rerun, Perssua, ChatGPT dots, OpenAI Business, Raycast, Modal)
  center the H1 and put real product proof directly below it.
- **Ruling:** the cliché is centered text over decoration, not centering.
  A centered hero is allowed when the first viewport also shows something
  real from the product (code, UI, its own output, named customer footage).
  Centered text over a mesh, glow or empty field stays a template tell.
  Asymmetric layouts remain taste's default when nothing real can sit below.

## Tech-default fonts

- **UI UX Pro Max** `data/typography.csv` recommends Space Grotesk + DM Sans
  for tech/startups, and JetBrains Mono + IBM Plex Sans for developer tools.
- **Impeccable** `reference/new-work.md` lists Space Grotesk, DM Sans and IBM
  Plex among training-data defaults; it also rejects "tech wants mono" as a
  reason. **frontend-design** asks for subject-specific type.
- **Ruling:** Impeccable's anti-default direction wins for new identities.
  Space Grotesk, DM Sans, JetBrains Mono and IBM Plex are allowed only when
  the project already uses them or the user asks. Category lookup is not that
  permission. Choose new brand type from the concept, legibility and required
  language coverage; "developer tool" alone does not choose a face.

## Mono labels

- **UI UX Pro Max** developer and dashboard pairings suggest monospace UI;
  **taste** v2 already bans monospace labels as house style.
- **frontend-design** calls small monospace data labels a template tell;
  **Impeccable** warns against tracked mono labels in editorial defaults.
- **Ruling:** frontend-design wins. Mono is for real code, identifiers or
  values where fixed-width alignment helps. Use the UI/text face for section
  labels, nav, eyebrows and metadata captions. Technical subject matter does
  not justify decorative mono. Explicit user type choices still win; the
  font-family restriction above applies separately.

## Who owns `DESIGN.md`

- **Impeccable** reads `PRODUCT.md` and `DESIGN.md` as project context and writes
  `DESIGN.md` via `document` / the `impeccable-documenter` agent.
- **taste-classics** `stitch-design-taste` also writes a `DESIGN.md`, in Google
  Stitch format. **taste** v2 does not touch it; its files go in `.taste-skill/`.
- **hallmark** reads `design.md` / `DESIGN.md` as a locked system and, on
  "lock the system", writes `design.md` at the root (or refreshes the
  `## Exports` of an existing one).
- **Ruling:** Impeccable owns `DESIGN.md`. The Stitch skill only runs on
  explicit request, and then writes to `DESIGN.stitch.md` unless the user says
  otherwise, so Impeccable's context is not overwritten. Hallmark reads the file
  but does not write it: "lock the system" goes to Impeccable `document`, and
  Hallmark's `tokens.css` stays beside the project stylesheet. The brand-first
  ruling below defines the identity flow's initial system handoff.

## Hallmark vs Taste: who leads a marketing page

- **taste** `design-taste-frontend` and **hallmark** both claim new landing
  pages, each with its own rulebook, real-browser inspector and fix loop. Hallmark deals a theme from
  its catalog of 48, asks four questions in one message and prints a Picks block.
- **Ruling:** one marketing lead per task. Taste stays the default. Hallmark
  leads when the user names it, names one of its themes, or asks for a themed or
  custom page, and `redesign` / `audit` run only when the user names Hallmark.
  The other pack is not loaded as support. Hallmark's Floor (no eyebrows, no
  tracked-caps labels, no middle-dot meta strings, 16 mandatory rules in all)
  binds only pages Hallmark led; it is not imported into Taste or product-UI
  work. Hallmark is for websites and new pages; app screens, dashboards and
  product UI stay with `frontend-design`, as for Taste.
- Hallmark's pre-flight treats `DESIGN.md` as a locked system and deals no
  theme. After the identity flow the page therefore inherits the approved brand,
  and Hallmark is only the Build lead. Its "ask once" message is skipped for
  anything the identity flow or the prompt already answered.

## Hallmark and image-first work

- **hallmark** runs a comp step (generated stills of the first viewport) when
  `TOGETHER_API_KEY` is set. **taste-imagegen** owns image-first work.
- **Ruling:** one image-first path per task. With `taste-imagegen` installed
  and requested, skip Hallmark's comp step. Hallmark's edit-time hook
  (`install-hook.mjs`) is not wired by this plugin; the user opts in.

## The base skill and the lead

- Every pack's rules about look and feel (Taste defaults, Hallmark's Floor,
  Impeccable's new-work) can disagree with **frontend-design**'s anti-template
  checks.
- **Ruling:** `frontend-design` is always loaded and its anti-template rules
  outrank another lead's taste defaults, below only the user's request, the
  project's system, accessibility and a skill's own scope line (ladder rules 1
  to 4). It never leads alone against a named lead; it sets the floor under it.

## Sleek (design-mobile-apps) and local design skills

- **design-mobile-apps** designs screens on sleek.design (paid API, needs
  `SLEEK_API_KEY`, the brief leaves the machine) and then implements them.
- **Ruling:** it runs only when the user asks for Sleek. Its output is a
  starting point: the implementation still follows the project's system and
  `frontend-design`, and motion goes to `emil-native`. Ask before sending a
  brief that contains private product details.

## Brand-first system and finish documentation

- The router's identity flow runs `brand` → `design-system` → landing.
- **Impeccable** `reference/new-work.md` normally writes a new world's
  `DESIGN.md` at finish through `impeccable-documenter`.
- **Ruling:** the router's brand-first order wins on this route. Establish
  approved brand decisions, `DESIGN.md` and tokens before landing code. The
  finish documenter reconciles them with the render and maintains
  `.impeccable/design.json`; it cannot silently replace the approved identity.
  Impeccable still owns the final durable documentation. A missing filename
  alone never erases an established brand visible in code.

## Direction comparison

- The router uses `emil-design-eng:prototype` for 2-3 key-screen directions.
- **Impeccable** `reference/new-work.md` uses concept-seed's dealt hand and a
  `serve-question` decision page for direction selection.
- **Ruling:** the router's picker owns selection on the identity route. Run
  the concept roll first and retain its assignment, seed key, challenger
  judgments and user overrides, then present the directions through Emil.
  Do not open a second direction decision page. Reuse the recorded pick in
  new-work's Build. Comp-led composition approval still runs inside that world.
  Prototype's immediate promotion step is deferred: selection hands the chosen
  variant to brand and system; production integration happens only in Build.
  This gives the user one identity choice grounded in a working key screen.

## Identity replacement with an existing system

- The router defaults to extending the incumbent system. **Impeccable**
  `reference/new-work.md` replaces the visual world on redesign.
- **Ruling:** a personality, identity or AI-look complaint is authorization
  for replacement within its scope. Existing `DESIGN.md` is evidence of the
  rejected world there. Keep the visual choices the user explicitly praised
  or fixed, product truth and working behavior; retain technical constraints
  and unaffected surfaces. This is replacement of identity, not permission
  to change libraries or capabilities.

## Scope of design-taste-frontend

- Taste v2 now covers app screens (dashboards, admin, settings) with their own
  run in `references/app-screens.md`, where v1 said it was not for them.
- **Ruling:** the stack's default does not change: product UI is led by
  `frontend-design` (the base) with UI UX Pro Max's UX guidelines, and Impeccable
  `harden` at the end. Taste leads an app screen only when the user asks for it.

## Component libraries

- **taste**: one design system per project, never ship shadcn/ui in default
  state.
- **UI UX Pro Max** `ui-styling`: shadcn/ui + Tailwind as the main path.
- **Emil** `pick-ui-library`: opinionated per-problem picks (Sonner, cmdk,
  Vaul...).
- **Ruling:** these agree once combined. Keep the project's system; shadcn/ui is
  the default for new React + Tailwind projects and must be themed (radius,
  color, type) before shipping; use Emil's picks for the problems shadcn does
  not cover.

## UX copy

- `ux-research:ux-copy` writes and reviews microcopy, errors, empty states and
  CTAs as its whole job.
- `impeccable:impeccable` `clarify` rewrites copy while working on a screen.
- `ui-ux-pro-max:brand` defines the voice.
- **Ruling:** `ux-copy` leads any copy task and follows the voice from `brand`
  (or `PRODUCT.md`) when one exists. Use `clarify` only inside an Impeccable
  pass on a screen. The em-dash ruling below applies to both.

## Critique: design file or built page

- `design-handoff:design-critique` reviews a Figma link, mockup, screenshot
  or description.
- `impeccable:impeccable` `critique` needs a file or URL and runs its detector
  in the browser.
- **Ruling:** with code or a running page, Impeccable owns the critique. With
  no code yet, `design-critique` owns it. Never run both on the same target.
  A screenshot of a page that exists in the repo counts as a built page.

## Handoff spec and tokens

- `design-handoff:design-handoff` says "use tokens, not values".
- `DESIGN.md` and the project's token files are the source of truth (see
  "Who owns `DESIGN.md`").
- **Ruling:** the spec names the project's existing tokens and never invents
  token names. With no system, it writes the raw value and proposes a token
  next to it; `ui-ux-pro-max:design-system` designs the token set if the user
  wants one. The spec's accessibility section lists requirements; Impeccable
  `audit` still checks them in code.

## Em dashes in UI copy

- **taste** v2 treats the em dash as a habit to avoid: one or two on a page
  read as writing, "more than a handful" is flagged by its lint.
- Nobody else has a rule.
- **Ruling:** apply it to UI copy the stack writes, as Taste does (a full stop
  instead of the habit). Do not rewrite copy the user
  supplied.

## Review before shipping

- **Impeccable** `audit` / `critique` / `polish`, **Emil** `review-animations`,
  **taste** pre-flight checklist and **frontend-design**'s anti-template list
  all review the same page from different angles.
- **Ruling:** do not run all of them. Impeccable `audit` always; Emil's review
  when the diff touches motion; taste's inspector and fix loop only on marketing pages it
  led. New marketing pages also follow Impeccable `reference/new-work.md`'s
  direction contract and `impeccable-finish-reviewer` screenshot gate. The
  caller supplies desktop/mobile captures; audit alone cannot pass identity.
  On personality, identity or AI-look requests, a missing signature or
  screenshot-backed interchangeability with a named competitor can be
  `Must fix`. Outside that scope, taste preferences remain non-blocking.
  A page Hallmark led replaces that screenshot gate with Hallmark's
  `sloplint --render` and fresh-context finish review (its own Step 7), plus
  Impeccable `audit` for accessibility. Do not run both finish reviewers.

## Which screenshot tool

- **hallmark** `capture.mjs` (routes x two sizes, `--dark`, `--scale`), **taste**
  `shoot.mjs` (full page with section tiles), **impeccable** `shot` and the
  `ui-reviewer` gate (1440 and 390 px) all take pictures; none covers landscape,
  font scale or states.
- **frontend-stack** `visual-state-matrix` shoots a page that shows every state
  in light and dark, three widths, both orientations and three font scales.
- **Ruling:** the tool that belongs to the lead skill serves its own loop
  (Hallmark's capture for a Hallmark page, Taste's shoot for a Taste page). For
  a screen or component with more than one state, or when the request names dark
  mode, landscape, large text or "all states", the matrix runs as the Review
  evidence, and the lead's inspector is not run on the same pictures twice.
  A dark cell that is not dark (the app switches by class or `data-mode`, not
  by `prefers-color-scheme`) is a setup error, not a pass: pass the app's switch.
