# AGENTS.md — BiasLens

<!-- fleet:rules:begin — generated from bitbaum/fleet templates/agent-rules.md; edit it there, not here -->

## Org rules

Read `bitbaum/fleet` `AGENTS.md`, `SHARED.md` and the registers it names before
inventing a host, a name, a page or a shared behaviour. Do not copy their facts
into this file.

- **Packages first.** If a `@bitbaum/*` package (or `bip-kit`, `limitkit`,
  `threadkit`, `ai-forms`) already does it, use it and fix a defect in the
  package, not in this app. Every chat is `@bitbaum/chatkit`, every search box
  `@bitbaum/searchkit`, every chart `@bitbaum/chartkit`, accounts
  `@bitbaum/accountkit`, model calls `@bitbaum/ai-kit`. Review this product's
  `package-plan.json` before building anything. When a second product needs
  what one product built (a map, a globe, a calculator), extract it into a
  package before writing the second copy.
- **The experience belongs to the package.** Anywhere a person types words
  there is a microphone (`@bitbaum/chatkit`: `Composer`, `DictationField`);
  articles are `@bitbaum/writingkit/react`, comments are chatkit's
  `CommentThread`, header, menu, tab bar and footer are `@bitbaum/sitekit`,
  every walkthrough or tour is `@bitbaum/sitekit/guide`.
  Apps own brand, words and backend, not the behaviour or the layout. If a
  component cannot do what the product needs, extend the package in the same
  session (fleet `AGENTS.md`, "The experience belongs to the package").
- **A gap is a task, not an answer.** Never end the work, or a reply, at "not
  supported" or "not available". When a source cannot be read or a case does
  not fit the model, find another way (another format or publisher, the
  official tool measured, the model extended) and do it. What truly cannot be
  done yet is tracked with its plan, never presented as a limit of the product.
- **Work from the plan, and keep it true** (the owner, 2026-12-26). The plan is
  `docs/prd/<name>/PRD.md` where there is one, else `ROADMAP.md`. Read it
  before you start; with Loki's tools connected, `loki_plan_read` shows it with
  the owner's newest changes. In the same pull request, tick what you finished
  and write in what was decided or added. End a commit message with
  `PRD: <item ID>` where the item has one, or `PRD: none, <why>`. Loki lists
  what was built and is in no plan.
- **We improve as we work.** Every session leaves the system better at the
  next one. When something fails, fix the cause where it lives (package,
  template, check, prompt, these rules) and add the check that would have
  caught it. Before building what a lab already ships (Claude, ChatGPT, Grok,
  Gemini, Cursor), study how theirs works and take the good parts. Write what
  the next agent needs where it will read it, dated (fleet `AGENTS.md`, "We
  improve as we work").
- **We only pay when somebody pays us** (the owner, 2026-12-23). A person's own
  AI key pays for itself: we are the plumbing. A subscriber's models are paid
  out of what they paid, never more. Everybody else gets free models and a
  clear offer to subscribe or bring a key. No spending on free users, tools or
  ads until the owner sets a loss budget in the back office
  (`@bitbaum/adminkit/spend`, `AiMoney`); do not propose any. Never write a
  second set of these limits in an app (fleet `AGENTS.md`, "Money").
- **Every page leads to an action.** What a reader learns, they can act on
  from the same screen: file, pay, apply, compare, ask, contact.
- **One shape per kind.** Things of the same kind look the same and sit in the
  same place (fleet `AGENTS.md`, "One shape per kind").
- **Designed, not generated.** Before building or restyling a screen, follow
  the `bitbaum-design` skill in `@bitbaum/design-tokens` (from 1.8.0:
  `.claude/skills/bitbaum-design` after `pnpm exec design-tokens-skill`, or
  `node_modules/@bitbaum/design-tokens/skills/bitbaum-design/SKILL.md`): one
  art direction, built on the tokens, then screenshotted with its `look.mjs`
  and fixed until it holds up. A visual pull request carries its screenshots.
- **GitHub Actions is CI and deploy** (decided 2026-12-23). Checks and deploys
  run on GitHub Actions. Gitea is an optional mirror.
- **One big PR per deployable unit.** Batch related work. Merge only when
  checks are green and the PR has no hold label. No duplicate CI runs. Open a
  non-draft pull request and leave it. Never merge by hand, through the merge
  API, with `--auto` or with an admin bypass. Never force-push a shared
  branch. Never use `--no-verify`.
- **Open source by default.** Existing public repos stay public. Private data
  (legal case, finances, other people's details, secrets) never goes in a repo.
- **Nothing made up.** A fact on a page or in a doc needs a source that was
  opened; where there is none, the line is removed or softened. A gap is
  filled with sourced data, never with a guess.
- **Bitcoin orange is for Bitcoin and top-of-funnel actions only.**
- **No model identifier** in anything pushed to a repository.
- Before you finish, run `node <fleet>/scripts/ci/docs-truth-audit.mjs --dir .`:
  the same check the sweep runs on every pull request.

<!-- fleet:rules:end -->

## One product integration target

All truth-seeking product feature work belongs in this repository. Do not
restart the TruthSeeker migration or deploy the superseded standalone
prototype. Read `docs/consolidation.md` for source inventory and
owner-approved public branding; preserve technical repository/hosting keys.
Before editing, inspect current main and open pull requests and use your own
branch. `ROADMAP.md` and `CHANGELOG.md` here are the canonical development
records; Loki ingests them into the fleet profile.

Media bias analysis engine. `README.md` holds the vision and the current
implemented state; this file is the operational guide and product contract for
agents.

## Product contract

Do not create a second product brief, brand, identity register or
shared-package implementation here. Loki's project profile is the source for
mission, vision, problem and solution. Update `ROADMAP.md` and `CHANGELOG.md`
in the same PR as the change they describe. Build plans for agents live in
`docs/plans/`.

The article output is **unverified AI analysis**, not an external fact verdict.
Keep evidence quality, framing, attribution and causal hypotheses visibly
distinct. A claim can be challenged; a human disagreement cannot be closed
merely by generating an AI answer.

References:

- [Public Open Epistemic Method v0.1](docs/methodology/open-epistemic-method-v0.1.md)
- [Truth Seeker → BiasLens migration handoff](docs/convergence-truthseeker.md)
- `src/lib/domain/epistemic-graph.ts` for claim/evidence/causal-link audit types
- `src/lib/analysis/report.ts` (report contract), `prompts.ts` (the two model
  passes) and `src/lib/domain/techniques.ts` (the published technique catalogue)
- `src/lib/analysis/` and `src/app/api/analyze/route.ts` for the URL/paste
  workflow; `src/app/analyze/` for the browser report

The first on-demand slice is integrated. Do **not** redo that migration, and
keep historical Truth Seeker code intact until production parity and rollback
checks succeed.

## Handoff

Start with `docs/HANDOFF.md`: current state, live URLs, known issues and ready-to-paste
next briefs. Every PR refreshes it together with `ROADMAP.md`.

## Stack

- Next.js (App Router) + TypeScript (strict)
- Drizzle ORM / PostgreSQL — `src/lib/db/schema.ts` is the SSOT for domain types
- Vitest for tests
- Node >= 20

## Commands

```bash
pnpm install
cp .env.example .env        # set DATABASE_URL
pnpm run db:generate         # drizzle-kit generate — new migration from schema changes
pnpm run db:migrate          # drizzle-kit migrate (needs a live Postgres)
pnpm run dev                 # local dev server
pnpm run build               # next build (production compile; no live DB needed)
pnpm run verify              # SSOT gate: see the `verify` script in package.json
```

## Verify (definition of done)

The `verify` script in `package.json` is the single source of truth for "green"
(it also runs `design:check` and `check:messages`); run it locally before
declaring any change done. GitHub Actions check every pull request; once it is
merged, the forge on git.orangecat.ch deploys it (merge bridge, then the deploy
reconciler).

Drizzle has no codegen: types derive from `src/lib/db/schema.ts` at typecheck
time, so `pnpm install` is the only prerequisite for `typecheck`/`build`.
`pnpm run db:generate` is only needed after changing the schema (it writes a new
SQL migration into `drizzle/`).

## Layout

```
src/lib/db/schema.ts   SSOT for domain types (Outlet, Article, Claim, Evidence, Narrative, ...)
drizzle/               SQL migrations generated by drizzle-kit
src/app/               App Router pages + API route handlers
src/lib/domain/        pure scoring logic (explainable, reproducible) + tests
src/lib/db/client.ts   the single Drizzle client (SSOT for DB access)
src/lib/api/           HTTP result shape
src/lib/config/        verification config
eval/                  rubric-graded model-output evals, run on demand (vitest.eval.config.ts)
content/               blog and research articles
messages/              UI strings per language (checked by check:messages)
scripts/               design check, browser smoke checks, one-off SQL
```

## Principles

Separate facts (`Claim`/`Evidence`) from framing (`Narrative`/`Frame`). Scores are
functions of stored evidence — never hard-coded — so they recompute and stay
auditable. Every score documents its input, algorithm, evidence, confidence, and
failure modes.


## Shared building blocks before implementation

Read the current Fleet [SHARED.md](https://github.com/bitbaum/fleet/blob/main/SHARED.md)
and inspect `package-plan.json` before designing or implementing a feature.
Identify and wire the applicable packages without waiting for the owner to name
them. Extend a shared package when the missing behavior belongs across products;
record a specific incompatibility before implementing a local replacement.

The root layout owns the one shared site shell, so every page inherits header,
footer, navigation and account access. Use sitekit's public entry blocks,
accountkit's runtime/screens/menu, bip-kit's publishing/development renderers,
and the complete design-tokens theme. Product-specific investigation logic and
editorial content stay here. `package-plan.json` maps actual bindings; it is not
a copy of the package registry or a second roadmap.

Shared package composition CI checks adoption, declared product surfaces and
the update path. Dependency updates pass tests and browser checks, merge under
the fleet policy, then deploy
through the existing host. A dependency listed but unused is not adoption.

## Design acceptance

Read `docs/design-contract.md` before interface work. All screens use its theme,
type and spacing roles. Validate input, loading, error and result states and both
account states at phone/tablet/desktop sizes before merging. Public design gates
are part of verify and browser:smoke, not optional screenshot polish.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
