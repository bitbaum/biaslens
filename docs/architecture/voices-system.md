# System design: readings, voices and pieces

Status: design, 29 Nov 2026. Steps 1 (an author on every simulation) and 2
(claims with proof; positions; approving, changing and answering by the
holder) are built. Everything under "Target" is a plan, applied in additive steps.

## What the product stores, in one picture

```mermaid
flowchart LR
  A[Article at its publisher] -->|examined| R[Reading]
  R -->|names| P[Profile: person or outlet]
  U[Account: a signed-in user] -->|asks for or brings| S[Piece in a voice]
  S -->|answers| R
  S -->|in the voice of| P
  U -->|claims, with proof| P
  P -->|holds| O[Positions: stated, cited, assumed]
  S -->|answered by| S
```

## Today

| Table | Holds | Limits |
| --- | --- | --- |
| `SavedReport` | A reading of one article (never its full text) | Language is fixed per reading |
| `Rewrite` | A rewrite or a simulated answer, its label, notes, and since migration 0012 its author | Separate from articles people write; no thread of answers |
| `WrittenArticle`, `Comment` | What signed-in people write and say | Not connected to profiles or simulations |
| `Profile`, `ProfileLink` | A person or outlet (Wikidata item) and its ties to readings and simulations | No memory yet |
| `ProfileClaim` | An account's claim on a profile: the listed address, the code, where it was read, the state (migration 0013) | Proof by X post or website only |
| `Position` | What a profile holds, by origin (migration 0013), and the claim a stated one was made under (0014) | `cited` is not written by any path yet |
| `UsageDay` | Counts per day and action | Counts only; allowances are read from `Job` |
| `Job` | A unit of model work, its state, result or error, and who asked (migration 0015) | One kind so far: `rewrite` |
| accountkit tables | Accounts, sessions, passkeys | Used as given |

Simulations and rewrites are queued as `Job` rows and run by a worker inside
the app's own process; a request answers at once and the page follows the
job. A reader's own key is still used inside the request, because it is never
stored. Readings (`/api/analyze`) still run in the request. Allowances are per
account (per address, under a daily hash, when not signed in), counted from
`Job`, so they hold across processes.

## Target

### Entities

- **Account** (accountkit). A person using the product. Has a display name.
- **Profile**. A public person or an outlet, identified by a Wikidata item, or
  later by a verified address for people Wikidata does not list. Exists before
  the person arrives.
- **Claim**. An account's verified ownership of a profile: the proof used
  (a code posted from an address the public record lists), when, by whom, and
  its state (pending, verified, revoked). One verified claim per profile.
- **Position**. One thing a profile holds, with its origin: `stated` by the
  owner, `cited` from a work with its source, or `changed` by a reader. Only
  the first two feed later simulations.
- **Piece**. Any text published here. One table instead of `Rewrite` and
  `WrittenArticle`:
  - `authorId`: the account that wrote, asked for or brought it. Never null
    for a piece shown on a profile once sign-in is required to publish there.
  - `voice`: `self` (the author speaks as themselves), `simulated` (in the
    voice of a profile, not approved by them) or `approved` (in the voice of a
    profile, approved by its verified owner).
  - `profileQid`: whose voice, when not `self`.
  - `origin`: `model` (which model and prompt version), `supplied` (written
    elsewhere), `hand` (written here by the author).
  - `inReplyTo`: a reading or another piece. This is what makes an argument a
    thread.
  - `label`: written by code from `voice` and `origin`, never by a model or a
    person.
  - notes, status (draft, published, withdrawn), visibility, timestamps.
- **Reading**. `SavedReport` as it is.
- **Follow**. An account follows a profile or a topic.
- **Job**. A unit of model work (a reading, a simulation, a check) with its
  state, so the request returns at once and the page shows progress.
- **Usage**. `UsageDay` plus a per-account meter for plans and limits.

### Rules the schema enforces

1. A piece in someone's voice always carries who made it and how. The label is
   derived, so a simulation can never present itself as the person's own text.
2. `approved` can only be set by the account holding the verified claim.
3. A reader's change to a position is stored as `changed` and never promoted
   without the owner or a source.
4. Nothing derived from pasted text is listed publicly as someone's article.

### Request path and scale

- **Now:** model calls in the request. Fine for a beta with tens of users.
- **Next:** a `Job` row per unit of work and a worker process on the same box
  (Postgres `FOR UPDATE SKIP LOCKED`; no new infrastructure). The page polls
  or streams the job. This removes request timeouts, lets a voice answer many
  articles in a queue, and gives one place to enforce spend caps.
- **Limits** move from addresses to accounts. Done for simulations by
  counting `Job` rows: limitkit's store is synchronous, so it cannot be backed
  by Postgres without a change to that package; its in-memory window stays as
  a burst guard. A plan will decide the allowance.
- **Reads** are plain indexed queries; profile pages cache public-source data
  on the row already. Postgres on one box carries this far beyond the first
  thousand paying users; the first thing to split off would be the worker.

### Packages

| Need | Package | State |
| --- | --- | --- |
| Accounts, sessions, passkeys | `@bitbaum/accountkit` | In use |
| Header, menu, tab bar, footer | `@bitbaum/sitekit` | In use |
| Composer and writing help | `@bitbaum/writingkit` | In use for articles; simulations should be edited in it too |
| Dictation, comments | `@bitbaum/chatkit` | In use |
| Threads of answers | `threadkit` | To evaluate for piece-to-piece replies |
| Articles and journal rendering | `@bitbaum/bip-kit` | In use |
| Model calls, own keys, spend caps | `@bitbaum/ai-kit` | In use |
| Limits | `@bitbaum/limitkit` | Burst guard per account or address; the daily allowance is counted from `Job` because the package's store is synchronous |
| Payments | `paykit` | Not yet used |
| Mail and notifications | `@bitbaum/mail-kit` | In use for sign-in only |
| **Languages** | **none exists** | See below |

### Languages

Each app carries its own copy tables. BiasLens has five (`report-copy`,
`reply-copy`, `rewrite-copy`, `profile-copy`, and inline English in pages),
with its own Swiss-German transform. The result is pages in two languages at
once: a German simulation inside English page furniture.

Proposed: one fleet package (working name `langkit`) that owns

- the list of languages and their fallbacks, including Swiss Standard German
  as a spelling variant of German, not a separate translation;
- how a page picks its language (the reader's choice, then the browser, then
  the content), and a switcher component for sitekit;
- typed message tables per app with a check that no key is missing in any
  language, run in each app's `verify`;
- formatting of dates, numbers and plurals.

It should wrap an established open-source message format, not invent one;
which library is a decision to make in the kits repository with a comparison
of two or three candidates against the fleet's server-rendered apps.

## Steps, each additive and shippable

1. Author on every simulation (done, migration 0012).
2. `ProfileClaim` and `Position` tables; claiming with proof (done, migration
   0013; the table is `ProfileClaim` because `Claim` is an article's claim).
3. `Piece`: new table, simulations and written articles written to both for a
   release, then read from `Piece`, then the old tables kept read-only.
4. `Job` and the worker; limits per account (done for simulations and
   rewrites, migration 0015; readings still run in the request).
5. `inReplyTo` between pieces; the argument as one page (done on `Rewrite`, migration 0018; moves with the `Piece` table).
6. `langkit` in the kits repository; BiasLens as its first user.
