---
name: visual-state-matrix
description: "Proves a screen or component holds up in every state and every display setting, by rendering all its states on one page and photographing them in light and dark, phone, tablet and desktop widths, portrait and landscape, and enlarged font. Use after building or changing UI, or when asked to check empty, loading, error, long-text and disabled states, dark mode, landscape, large text or small screens, or to find what breaks and fix it. Needs a running page and a browser."
---

# Visual state matrix

A screen is not done when its happy path looks right. It is done when every
state it can be in looks right in every setting a user can have. This skill
makes the agent build that proof itself: one page with all the states, one
photo of each cell of the matrix, a look at every photo, fixes, photos again.

It runs after Build, as the evidence for the router's Review step (step 8 of
`frontend-stack:frontend-stack`). It does not choose a look; `impeccable`
`polish`, `harden` and `adapt` say what good looks like, and this skill finds
where the render breaks.

## 1. List the states

Write the list before any code, from the component's props, the data it
loads and the flows it sits in. Start from this and cut what cannot happen:

- **Data:** empty, loading (first load and refresh), error (whole page, one
  field, network down, forbidden), partial, success, one item, many items.
- **Text:** the longest realistic title or name, a long word with no spaces
  (an email, a URL, a path), translated copy about 30% longer, big numbers,
  empty strings, right-to-left when the product ships it.
- **Control:** disabled, read-only, focused, hover, active, selected, invalid,
  with and without an icon.
- **Context:** inside a narrow card or sidebar, over an image, in a dialog.

Name each state in kebab-case (`empty`, `error-network`, `title-very-long`).
Those names become the file names and the lines in the report.

## 2. Build the page that shows them all

Same components as production, forced into each state by props, fixtures or a
mocked request. Never a copy of the markup. Freeze what moves: time, random
data, animations (use `prefers-reduced-motion` or the project's test flag), so
two runs give the same picture.

- **The project has Storybook** (`.storybook/`): one story per state. The
  script reads the story list from the running Storybook (step 3), so there is
  nothing else to build.
- **No Storybook:** one route (`/__states`, a dev-only page, or a static
  `states.html`) with one element per state: `<section data-matrix-state="empty">`.
  Keep it out of production builds and out of the sitemap. The script reads the
  `data-matrix-state` attribute (`--state-attr` renames it). Not `data-state`:
  Radix and shadcn put `data-state="open|closed|checked"` on their parts, and
  every one of them would count as a state.
- **One state per URL** (several routes, or an app that renders a screen per
  `?state=`): `--state-root "<css>"` takes that element as the state when the
  attribute is absent. `--storybook` sets it to `#storybook-root`.
- **The screen sits behind a login or a backend** (Connect's `/rotinas`, a
  dashboard): do not shoot the real app. Add a throwaway preview entry that
  mounts the real page component, replaces the auth module with a fixed admin
  (a bundler alias), replaces the service functions with fixtures per state
  (full, empty, never-resolving for loading, rejecting for error, long text),
  and answers any other request with an empty array. Keep it untracked or in a
  scratch worktree, and delete it after. The shell around the page (sidebar,
  header) is then missing: say so in the report.

If a state needs a click or a typed value to appear, make the showcase render
it already open or filled. The matrix shoots pages, it does not drive them. To
drive a flow first, use the session's browser tooling or `webapp-testing` when
it is installed.

## 3. Shoot the matrix

```bash
node "${CLAUDE_SKILL_DIR}/scripts/matrix.mjs" <url | file.html> --out state-matrix --name login
```

Defaults: themes light and dark; phone 390x844, tablet 834x1194 and desktop
1440x900; portrait and landscape (desktop only landscape); font scale 1, 1.5
and 2. That is 30 cells per page. Flags: `--routes /a,/b`, `--storybook
<base-url>` (shoots every story; `--filter <text>` keeps some), `--viewports`,
`--orientations`, `--themes`, `--scales`, `--wait <ms>`, `--idle-timeout <ms>`
(how long to wait for the network to go quiet after load, 8000; a long poll
never does; 0 skips the wait), `--dpr`, `--strict` (exit 1 on any problem). Output: one PNG per
route and cell (the name carries a short hash of the route, so two routes with
the same slug never overwrite each other), and `report.json`. A Storybook
hosted below a path (`https://host/storybook`) keeps that path. Time: about 2 s per photo, so 30 cells of 15 routes is
15 minutes; narrow the first run.

It needs `playwright-core` or `playwright` (the project's, a global one, or
`MATRIX_PLAYWRIGHT=<dir holding node_modules>`) and Chrome (`CHROME_PATH`).
`node matrix.mjs --check` says what is missing. Without a browser, say so in
the report and do not claim the matrix ran.

**Dark mode must be switched the way the app switches it.** The script always
emulates `prefers-color-scheme`. Find the app's own switch (grep for `dark`,
`data-theme`, `data-mode`, `next-themes`) and pass it: `--theme-class dark`
for a class on `<html>`, `--theme-attr data-mode` for an attribute
(`--theme-attr data-theme=day:night` for other values). Open one dark photo
first: a dark cell that looks light means the switch was missed. `report.json`
says what happened per cell: `themeRequested` is what the matrix asked for and
`themeApplied` is how (`attribute data-mode=dark`, `class dark`, or
`prefers-color-scheme only (the app may ignore it)`). If the app puts its own
theme back, the cell gets `theme-not-applied`.

**Font scale, and what it cannot do.** Playwright has no text-size option. The
Chrome DevTools command `Emulation.setEmulatedOSTextScale` is accepted and
changes nothing (measured on Chrome 159 on 16/12/2026, headless, desktop and
mobile emulation); `setFontSizeMultiplier` is not in Playwright 1.63's
protocol. What works is the browser's own "default font size" setting, written
into the throwaway profile (16px times the scale). It scales `rem`, `em` and
keyword sizes, as for a user who raised the setting. It does not scale text in
`px`, or a root set to `html { font-size: 16px }`; those do not scale in a real
browser with that setting either. If the app sizes its text in `px`, the x1.5
and x2 photos look the same as x1: say that in the report, it is a finding,
not a pass. `report.json` has `rootFontPx` per cell as proof of the scale.
Android's and iOS's own text scaling differ in detail; this is an
approximation of the browser setting, not of a phone.

For a large app, narrow the first run (`--viewports phone --scales 1,2`) to the
cells most likely to break, then run the full matrix once when it is clean.

## 4. Look, fix, shoot again

1. Read `report.json`, grouped by state and kind, not line by line (one
   defect repeats in every cell and every state). A `problems` entry is one of:
   `content-wider-than-box` (an element holds more than its box shows; boxes that
   scroll on purpose and visually hidden text are skipped), `outside-viewport` (a state, or a
   fixed-position child of it, past the screen edge), `horizontal-scroll` (the page), `no-states-found` (the page has no state
   element: often the dev server's error overlay, the entry prints what the page
   shows), `page-error`, `error-overlay` (Vite, webpack, or a Next.js error dialog; the
   Next.js dev indicator alone is not one) and `theme-not-applied`. An intended ellipsis shows up
   too; keep it if it is a decision. A cell with `no-states-found` or an error
   is a broken setup, not a finding about the UI: fix it first.
2. Open the photos, worst cells first: phone landscape at x2, phone portrait
   at x2 in dark, tablet landscape. Then one cell per viewport. The script
   finds overflow, not ugliness, so look for: text clipped or touching an edge,
   overlapping controls, a button that falls off the screen in landscape,
   unreadable contrast in one theme, a layout that ignores the tablet width,
   touch targets below about 44px on phone cells.
3. Fix the cause, once, in the component or the token (wrapping, `min-width: 0`,
   `rem` instead of `px`, a missing dark token), not cell by cell.
4. Shoot again only the cells that failed (narrow with the flags), then the
   full matrix once at the end. Stop after three rounds and report what is
   still broken.

## 5. Report

Say, in this order: the states listed; the cells shot (counts and flags); the
problems found and fixed, each with the cell it appeared in; what is still
open; what was not covered (no real device, no `px` scaling, states that need
a live backend, themes the app has beyond light and dark). Do not write
"passed" for a cell nobody opened.

## Notes

- `hallmark:hallmark` `capture.mjs` and `taste:design-taste-frontend`
  `shoot.mjs` are for marketing pages (a few routes, full page, tiles per
  section). This script keeps their flag style but adds what they lack: phone
  and tablet landscape, font scale, `data-mode` and class dark switching, and a
  per-state overflow report. Their files are generated from upstream and are
  not edited here.
- The `ui-reviewer` agent's screenshot gate (1440 and 390) is the minimum for a
  review; this matrix is the long version of it.
