# BiasLens interface contract

Read this and Fleet SHARED.md before changing a screen. Shared package bindings
remain in package-plan.json. Product requirements and canonical development
records retain their existing owners.

Two directions, never mixed on one screen (bitbaum-design `directions.md`):

- **Editorial** for public pages (home, about, method, journal, numbers,
  legal) and the top of Voices: the serif display face design-tokens ships
  (Instrument Serif, weight 400, large, tight, set left), Inter for text, a
  warm off-white page, ink text, the indigo accent for links only, one
  treated photograph per hero with a quiet credit, hairlines instead of cards.
  A page opts in with the `.editorial` class; the serif exists nowhere else.
- **House** for tools and accounts (examine, readings, write, desk,
  settings): the sans display, calm hierarchy, one primary action.

Neutral surfaces, ink actions and one interaction accent. Status must be
stated in text, never inferred from colour. CSS modules consume theme roles;
colour literals belong only to the theme adapter (`src/app/theme.css`). No
decorative gradients, shadows, rainbow charts or page-specific typography
scales.

**Photographs (changed 6 Dec 2026).** A photograph may carry a public page
because a page of words alone did not tell a first-time reader what the
product is about (owner, 6 Dec: "right now there are no pictures, no
nothing"). Text over a photograph must stay readable, so a photograph is
always treated the same way: `.photo-treated` (desaturated by
`--photo-filter`, darker at night) under `.photo-scrim`, a fade into the page
colour (`--scrim`). That fade is a functional scrim, not decoration, and it is
the only gradient allowed: it is written once in `theme.css` from the
`--scrim` role, and `scripts/design-check.mjs` fails on a gradient anywhere
else or on one that does not use `--scrim`. Every photograph comes from
`src/lib/content/photos.ts` with its author, licence and source, credited on
the page and on /about. No photograph inside a tool.

**Night.** The page follows the device's colour scheme. Night is its own
palette in the theme adapter (`prefers-color-scheme: dark`), never inverted
colours; photographs darken through `--photo-filter`.

Use the same page-title role for application pages, the same card-title role
for tool cards and the same body/label/metadata roles everywhere. Reading pages
use a narrower measure while retaining the same typography. Use a consistent
8px spacing rhythm, 44px minimum targets, visible keyboard focus and reduced
motion support. Keep exactly one obvious primary action on each screen; everything else is
a quiet secondary or a text link.

Header: the workspace and working tools. Footer: grouped product, method and
development links. Account access: identity/security; the notebook is a tool,
not an account setting. Use explicit labels describing input or action. Do not
suggest cloud saving, verification or automated transcription where absent.

Before shipping, exercise real input, loading, errors, successful results,
export, notebook continuity and both account states. Inspect screenshots at
390, 834 and 1440px, check for overflow and contrast, and compare sibling pages.
Run verify, production build and browser:smoke. Fix shared rendering behavior
upstream, release it and consume it under the fleet rollout policy. Never waive
a design gate to get a screenshot through; update a changed contract with the
user-visible rationale and a regression check.
