# BiasLens: profiles people want to see, and a way to check everything (plan of 1 Dec 2026)

Status: sections marked **Built** are on branch `feat/next`, not yet merged or
live. Everything else is planned, not built. Owner: G.

## Why this plan

Two live simulations on 1 Dec 2026 showed what is wrong. A simulated Laura
Rudas denied being a Palantir executive, which she is. A simulated Alex Karp
answered "Erstens… Fünftens" like a press office and argued the opposite of
his public stance. The suggestions under them called a founder of Palantir its
critic. The page named the article it answered without linking it, and did not
say which model wrote the text.

The owner's direction from the same day: profiles are the hook (everyone wants
to see theirs, and it must look good); links and ways to check must be
everywhere; say which model wrote a text and how to get a better one; profiles
for companies and countries too; adding a profile must be easy, with AI doing
the searching; and document what is built and what it will cost to run.

## Rules that do not bend

- A fact shown about a person has a source that was opened, and a link to it.
- A label, a role, a description is written by code from a source, never by a
  model's guess.
- A simulation never decides who the person is: it does not deny or confirm
  their job, role or knowledge.
- No profile is made by guess. No profile of a private person is public unless
  a human asked for it and it passed the checks in section 5.
- Nothing is merged piecemeal while Gitea is the only runner: build, push, and
  merge once.

## 1. Simulations that are true to the person

**Built** (prompt `rewrite@1.10`):

- Self-denial check (`selfDenials`): a first-person sentence that denies a
  job, role, membership, involvement or knowledge goes back once; if it stays,
  nothing is published.
- No rebuttal by numbers (`pointByPoint`), and the prompt asks for one
  argument, not an answer to each charge.
- Notes pass: 2,400 tokens; a cut-off, malformed or empty answer is retried.
- A plain line when every marked position is assumed.

Planned:

- **Identity card for the writer.** Wikidata employer, position, party
  (with labels), the Wikipedia introduction, and the article's own sentences
  about the person, given to the writer as "who this is", each with its link.
- **Built: identity card for the writer** (`personCard`, prompt `rewrite@1.11`): Wikidata facts and the Wikipedia opening, marked as possibly out of date.
- **Thin-record refusal: not built, on purpose.** A simulation already needs a Wikipedia article, so the record is never empty, and Rudas's problem was an out-of-date record, not a thin one. The line shown when every position is assumed does the warning. Revisit with the eval.
- (Was planned:) **Thin-record refusal.** If the works catalogue has nothing by the person
  and the article quotes nothing from them, refuse with a plain line and show
  what is on record instead.
- **Real sources for "from their record".** A note marked "known" must cite a
  work in the profile's catalogue, or it is downgraded to "assumed" by code.
- **The two cases in the eval,** with sourced quotes, run in capped slices.

Edge cases:

- The public record is out of date (Wikidata calls Rudas a politician and
  lists no employer). The article's account wins over the short description;
  the simulation may not contradict either.
- The article is wrong about the person. The simulation may say a fact is
  disputed and what would settle it; it may not state a counter-fact.
- A legitimate denial of an accusation ("I did not order this") is not a
  denial of a role. The check looks for role words only; an opinion with a
  negation passes. A false positive costs one revision, never a wrong text.
- A person who has died: never a witness to anything after their death
  (existing rule), and no "I knew nothing" about later events.
- A text supplied by a reader goes through the same checks before it is shown
  under a real name.
- All free models at their limit during a revision: the job fails with the
  capacity message; a half-checked text is never published.
- A holder's own answer is theirs and skips these checks; it is labelled as
  written by them.

## 2. A way to check, next to every claim

**Built:** the answered article is a link; each opened note offers "Look this
up" (a web search for the name and the passage), "Open the article", "See how
the article was read". Suggested voices carry Wikidata's description and link.

Planned:

- Every name on every page links to its profile when one exists, and to "Find
  this person" when none does.
- "Ask AI about this passage": opens the article chat with the passage quoted
  and the question "what supports this, and what would refute it?". Answers
  cite the article's own passages.
- Each finding in a reading links to the passage it rests on (deep link with a
  text fragment where the browser supports it).
- "From their record" notes link the work itself.

Edge cases:

- A pasted text has no address: the link goes to the reading here, or is plain
  text when the reading is private. Never a dead or invented link.
- A paywalled article: the link still goes to the publisher; the page says the
  full text may need a subscription.
- A source that has moved or gone: links are shown with the date they were
  read; a later check can mark a link as gone, never rewrite it.
- A search link sends the query to the search engine only when the reader
  taps it; nothing is fetched in the background.
- Text fragments are not supported by every browser; the link must still open
  the page.

## 3. Which model wrote it

**Built:** the model is named on the public simulation page and links to a
page per model (`/models`): maker, size, open weights, licence, date, each read
from the model's public listings on 1 Dec 2026. The pages say a free model is
not the strongest and lead to "Use your own model".

Planned:

- The same line on readings and on a holder's page.
- A paid plan with a stronger model: plan page, price, checkout, and a "write
  this again with a stronger model" button on every free text. Blocked on the
  owner switching paid AI on and choosing a payment provider.
- A side-by-side: the same article answered by a free and a stronger model,
  labelled, so the difference is shown rather than claimed.

Edge cases:

- The free router picks a model with no page: the raw model name is shown,
  never a guessed description.
- A model is retired or renamed: old texts keep the name they were written
  with; its page says it is no longer in use.
- A text revised by a second model: the page names the model of the final
  text; the eval records each pass.
- A reader's own key: the key is never stored on the server beyond the
  request, and the model's name on the text comes from the provider's answer.

## 4. Profiles worth looking at

**Built:** the person's picture or the outlet's logo from Wikimedia Commons,
linked not stored, with a credit to the file's page.

Planned:

- A real layout: picture, name, one-line description, key facts as a card,
  then "In their own words" (works with sources), "In the press" (readings
  here that name them), "Answered here" (simulations, labelled, apart).
- Pictures through Cloudflare: a cache in front of Commons, and object storage
  (R2) for images made here. The AI images of investigations are still base64
  rows in Postgres and move out.
- A social preview image per profile that uses the picture.
- Works for prolific people: paged, newest first, grouped by kind, searchable.

Edge cases:

- No picture on Wikidata: a typographic placeholder, never a picture found by
  search (wrong-person risk, and rights).
- A picture whose licence needs attribution: the credit links the file page;
  the next step is to read author and licence from Commons and print them.
- A logo is a trademark even when Commons hosts it: shown only as
  identification on the outlet's own profile.
- A picture is deleted from Commons: the image element hides itself on error;
  the record is refreshed on the next read.
- A person asks for their picture to be removed: an opt-out list per profile,
  like the simulation opt-out.
- Two people with the same name: never merged; the page says "not the same as"
  with links when Wikidata records it.

## 5. Adding a profile

Today a profile exists only for a name that matches one Wikidata item, and is
made when an article by them is read or a simulation of them is asked for.
There is no way for a reader to add one.

Decision taken as the cautious default (the owner may change it): profiles are
**suggested by people, never created automatically for everyone an article
mentions**. Reasons: common names attach the wrong record; most people named
in the press are not public figures, and a page that gathers everything about
them is a legal and reputational risk in Switzerland and the EU; and reading
everything about everyone is where the cost would go, for pages nobody asked
for.

**Built:**

- **"Find or add a profile"** on `/who`: type a name. One match on Wikidata:
  the profile opens. Several: pick one from the candidates. None: suggest it.
- **A suggestion** (signed in): the name, who they are in one line, and at
  least one public source (a link that is opened and must answer). It is
  stored, not published.

Planned:

- **Profiles without a Wikidata item** (the Anja Kyia Dräger case: a
  philologist, translator and unionist with press coverage and no item that
  could be confirmed). Published only when: two independent public sources
  were opened and name the person in a public role; the facts shown are only
  those the sources state, each linked; the page says "suggested by a reader,
  built from these sources"; no simulation unless the public-voice test
  passes; the person can claim, correct or remove it. **Needs the owner's
  yes** before any such page is public.
- **AI-assisted enrichment** as queued jobs: search the press and catalogues
  for the name with the confirmed identifiers, propose works and facts with
  their sources, a person confirms. The model proposes; code checks each link
  answers and names the person; nothing unconfirmed is shown.
- Profiles for **companies, public bodies, countries and parties**: the same
  identity rule (one Wikidata item), their own fact lists, and a holder's
  statements as their press releases.

Edge cases:

- A name with many matches: never the first; the reader picks, with
  descriptions shown.
- A suggestion for a child, a private person in a news story, or a victim of a
  crime: refused by rule (no public role in the sources).
- A source that does not name the person, is a social profile, or cannot be
  opened: does not count.
- Abuse (a profile to harass someone): suggestions need an account, are
  limited per day, and the person's removal request wins without argument.
- The same person suggested twice, or under two spellings: matched on the
  sources and identifiers before a second page is made.
- A suggested person later gets a Wikidata item: the profile is tied to it and
  keeps its sources.
- The suggester deletes their account: the suggestion goes with it; a
  published profile stays, no longer linked to them.
- The person has died: historic rule for simulations; relatives may ask for
  removal.
- Right of reply: a claimed profile's corrections outrank what readers added.

## 6. Languages and navigation

Owned by the kits session (copy as ICU messages, the shared header and menu).
What this repository must hold to: one language per page (the reader's), the
quoted text keeps its own; no English headings on a German page.

## 7. The name, the logo, the marketing

The name is one file (`src/lib/config/brand.ts`). There is no logo: the mark
is the letters "B/L", and the icon and preview images are drawn by code from
the name. So a new name changes everything at once, and a real logo is a new
asset to make, with one field (`logoPath`) waiting for it.

## How it is built, and from what

- **App:** Next.js (App Router), one process on the fleet's host, Postgres.
- **Shared packages (bitbaum):** accountkit (accounts, deletion), ai-kit
  (model chains, cooldown), limitkit (rate limits), sitekit (header, footer),
  chatkit (dictation), langkit (languages), writingkit (the composer), chartkit,
  bip-kit, design-tokens, mail-kit.
- **Work off the request:** a `Job` table in Postgres is the queue; readings
  and simulations run in a worker inside the app; allowances per account.
- **Sources read live:** Wikidata, Wikipedia, Wikimedia Commons, catalogues
  of works, the article's own page. Each read is cached with its date.
- **Checks by code:** quotations, own-record figures, self-denial, numbered
  rebuttal, labels, suggested voices, links.
- **Eval:** `pnpm run eval:voices`, sourced cases, capped so it never drains
  the key the live site uses.

## What it needs to run, and what we do not know yet

Measured:

- The free Groq key allows 200,000 tokens a day on the main model and 8,000 a
  minute; it was found at 198,305 used on 30 Nov 2026. It is shared by every
  app that uses it.
- One simulation is a write pass, a stance pass, a notes pass, and up to three
  revisions; one reading is two passes.
- A swissinfo article page is about 2 MB of HTML around a short text.

Not measured, and needed before any budget is stated:

- Tokens per reading and per simulation at the median and the 95th centile.
- How many profiles a reading creates, and how many works a prolific author
  has (the paging and storage plan depends on it).
- Storage per profile (record, works, readings) and its growth per month.
- The cost of the same work on a paid model, per text.
- Wikimedia and Wikidata request limits for a server that reads profiles in
  volume (this container was rate-limited on 1 Dec 2026 after a few requests;
  a production reader needs an identified client and a cache).

What grows with content, in order of cost: model tokens (every reading,
simulation and enrichment job); fetched pages (bandwidth and a polite crawl
rate per site); Postgres (works and readings, not pictures); object storage
and a cache for pictures; search (once works are searchable).

## Order of work

1. Done on `feat/next`: sections 1 to 4 as marked, account deletion, the
   fleet binding fix.
2. Done on `feat/next`: "Find or add a profile" and suggestions (section 5).
3. Done on `feat/next`: identity card for the writer. Open: the two eval cases.
4. Done on `feat/next`: "Ask AI about this passage"; suggested voices link to profiles. Open: every name in a reading.
5. Profile layout; works paging; pictures through Cloudflare.
6. Done on `feat/next`: organisations (companies, parties, public bodies) and countries. Open: an organisation's own statements.
7. Paid plan, once the owner switches it on.
8. One merge, one deploy; the coordinator tests each change live.

## Not tested

Nothing on `feat/next` has been walked in a browser or run against a real
model. The test suite passes. The eval has two measured cases out of fourteen,
from before these changes.
