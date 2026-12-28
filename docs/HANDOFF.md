# Handoff — BiasLens investigations and rewrite desk

- created_date: 2026-11-02
- last_modified_date: 2026-12-28
- last_modified_summary: The pages say only what the code does: who gets a profile, and what the numbers count.

Last refreshed with the PR that touched it. Read this first, then `AGENTS.md`.

## The pages say only what is true (28 Dec 2026)

Words only, no behaviour changed (en, de, fr, ru; `CHANGELOG.md` has the list).

- The note under "Find a voice" (`who.find.note`) now says what the code does:
  the search offers only entries with a Wikipedia article (`offer` in
  `src/lib/entities/find.ts`), while the author and outlet of an examined
  article get a profile when the name leads to one Wikidata entry, with or
  without a Wikipedia article (`resolveProfile` in
  `src/lib/entities/profile.ts`, called from `src/lib/entities/attach.ts`).
- **Open, the owner's decision:** whether an author's profile should need a
  Wikipedia article and a match with the outlet, as a simulated voice does
  (`checkPublicFigure`), and what happens to profiles made on a name alone. It
  is not a plan item until that is decided.
- `/numbers` says that every action counts whoever did it; `count` in
  `src/lib/usage/store.ts` keeps a day, a kind and a number, nothing else.

## One door for every model call (28 Dec 2026)

Every model call is `ask()` from `@bitbaum/ai-kit` (1.48.1), never
`complete()`: `src/lib/analysis/execute.ts`, `src/lib/rewrite/execute.ts` and
five routes (`api/ai/form-assist`, `api/article-chat`,
`api/investigations/[id]/revise`, `api/writing/assist`,
`api/writing/what-happened/check`). Each call says three things:

- `app: APP` (`src/lib/ai/app.ts`), the name it is counted and logged under;
- `feature`, what it is for: `reading`, `rewrite`, `simulation`,
  `article-chat`, `investigation`, `writing-help`, `first-person-check`,
  `form-assist`;
- `priority: 'waiting'`. A person waits for every call BiasLens makes: the job
  worker only runs readings and texts somebody started and is following. A
  call nobody waits for (a scheduled job, should one come) says
  `'background'`; ai-kit then lets it step back while the free models are
  short, and it ends as `TurnUnanswered` with `reason: 'deferred'`.

What `ask()` keeps: the order of the chain as given (so `VOICE_ORDER` and a
paid link in front still decide), `timeoutMs` and `maxTokens` for every link,
and ai-kit's spend rules. What is new for a reader: a model that just answered
empty or too late is left out for a while, as one at its rate limit always
was. That is `remember: REMEMBER` on every call (`'faults'`,
`src/lib/ai/app.ts`): ai-kit's own default keeps a model's limits only,
because in an app with short checks beside a chat an empty answer to a check
says too little. Here every call is a long answer, so it stays. The memory is
ai-kit's (`sharedTurnMemory()`), one per process;
`linkCooldown` in `src/lib/ai/capacity.ts` reads it. A reader's own key is
asked whatever the server's link of the same name just did.

`src/lib/ai/one-door.test.ts` fails when a file imports `complete` or
`completeStream` from ai-kit, and when a call to `ask` does not say
`remember: REMEMBER`. A test that stands in for ai-kit gives `ask`,
`sharedTurnMemory`, `ChainExhaustedError` and `TurnUnanswered`, as
`src/app/api/analyze/route.test.ts` does.

## The models page follows the chain (28 Dec 2026)

`/models` used to list every profile in `src/lib/config/models.ts`. It now lists
`freeModelsHere()` (`src/lib/ai/capacity.ts`): the profiles of the models in
`usableChain(freeChain('BIASLENS'))`, so a provider without a key and a model the
server keeps for another product (ai-kit's `AI_RESERVED_MODELS`, set in the
server's shared environment, not in this repository) are not named as writing
here. The production server kept `openai/gpt-oss-120b` for another product for a
few hours on 28 Dec 2026. The line was removed the same day: no product is kept
from a shared free model. Nothing is kept on the server since then, so the chain
here is ai-kit's free chain as it is.

- A profile stays in `models.ts` after its model leaves the chain: texts credit
  it and link to `/models/<slug>`. That page then shows `detail.dekBefore` and
  `detail.hereBefore` instead of "one of the free models that write".
- On a machine without a free key the chain is empty; the helper then gives
  every profile and no count, so a preview shows the table.
- `VOICE_ORDER` in `src/lib/ai/voice-chain.ts` still names models that are no
  longer asked. That is harmless: it ranks the links it is given. Whenever
  `openai/gpt-oss-120b` is not in the chain, the only strong links for a
  full-length voice are the free OpenRouter models; while they are cooling,
  `strongVoiceAvailable` is false and the job waits (`waiting_for_model`).

## Shared article source with OrangeCat (23 Dec 2026)

`@bitbaum/articlekit` was not in `bitbaum/kits` and not on npm. BiasLens reads the shared file through `src/lib/articlekit` (swap: that folder's `index.ts` becomes `export * from '@bitbaum/articlekit'`).

Frontmatter both products should keep:

```yaml
---
title: "Why the river rose"
byline: "Cato"
date: "2026-03-01"
series: "Open Builder Stack"
topic_tags: ["economics", "compute"]
canonical_url: "https://orangecat.ch/blog/why-the-river-rose"
crosspost: ["orangecat", "biaslens"]
---
```

- `author` / `tags` remain accepted aliases. A placeholder or non-https `canonical_url` is treated as absent.
- Hood folds are ` ```deep Title `, ` ```hood Title `, or `<details><summary>Title</summary>…</details>`.
- `/write` strips frontmatter on paste. `/write?import=<article.json URL>` prefills from OrangeCat's `sharedArticle()` JSON and keeps uploaded image URLs.
- `/series/<slug>` lists journal posts and published written articles in that series. Each piece shows "Part of the series: <Name>".
- When `canonical_url` points at OrangeCat, the article says "Originally published on OrangeCat (<url>)".
- Import/export of a source file is `FEATURE_ARTICLE_IMPORT` (`/write/import`, `POST /api/articles/import`). Off: those routes 404. No real article was imported.

## User-review pass (23 Dec 2026)

- **Share a reading**: `/r/<id>` and the examination result mount `ShareBar` (`src/app/_components/share/ShareBar.tsx`). WhatsApp, Telegram and X are one tap; other networks stay under "Send with". Written articles keep Share as the primary action and add WhatsApp and Telegram. `/articles/<id>/opengraph-image` draws the article card.
- **Home**: a headline opens `/analyze?u=…`. "Original" still goes to the publisher. `ContinueReading` reads `biaslens:last-reading` from this browser only.
- **AI lenses**: `src/lib/config/lenses.ts`, shown in Rewrite only when `FEATURE_AI_LENSES=1`. Off by default.
- **AI keys**: readings use `@bitbaum/ai-kit` `freeChain('BIASLENS')` with `GROQ_API_KEY` and `OPENROUTER_API_KEY`, the same names OrangeCat and Loki use. Gemini stays off the free chain because it bills.
- **First visit**: `/who` keeps Examine as the primary action; find, debate and the page list open on request. `/write` opens on the composer. Signed-out `/desk` is one line and Sign in.


## New direction (read first)

As of 2026-11-03 the product direction is `docs/plans/2026-11-one-loop.md`: collapse Examine/Investigate/Rewrite/notebook into one article page (Read · Talk · Check · Rewrite), add chat, a followed-sources feed and sitekit nav. Its last section is a ready-to-paste build brief for phase 1. The briefs further down are superseded where they conflict.

## The back office (23 Dec 2026)

`/manage` is `@bitbaum/adminkit`'s `backOfficePage` over `src/lib/manage/data.ts`; access is the account's role (`src/lib/manage/access.ts`, accountkit's `createManagers`, tables `admin_invites` and `admin_events`). The first admin is named by `OWNER_EMAILS` or `OWNER_ACTOR_IDS` in the box environment; while neither is set and no account has the role, `/manage` is a 404 for everybody. The Inbox is `ProfileSuggestion`: declining and reopening only, since publishing a profile about a person needs the owner's yes.

## Author profiles, flagged off (13 Dec 2026)

- **Flag**: `FEATURE_AUTHOR_PROFILE=1` (`src/lib/config/features.ts`). Off (the default, and in every deployed environment): `/author/<handle>`, `/cato` and `/api/author` answer 404, settings shows nothing of it and `authorBylines` (`src/lib/authors/load.ts`) returns an empty map, so bylines are unchanged.
- **Model**: one additive table, `AuthorProfile` (`drizzle/0023_author_profiles.sql`): accountId (PK), unique lowercase `handle`, `displayName`, `bio`, optional `portrait` (a `/media/` upload), up to four https `links`. Not the Wikidata `Profile` table: a citizen author is not a public record. Rules (handle shape, reserved words, owner-only `cato`/"Cato" via the verified `BRAND.contact` address) live in `src/lib/authors/profile.ts`; reads and writes in `src/lib/authors/store.ts`; deleted with the account (`removeAccountData`).
- **Surfaces**: `/author/[handle]` (editorial masthead, published pieces as a column, `?edit=1` for the writer), `AuthorProfileEditor` in `/settings#author-profile`, `AuthorName` bylines on `/articles` and `/articles/[id]`. Words under `author` in `messages/*.json` (EN/DE/FR/RU).
- **To switch on**: the owner signs in with the contact address, saves handle `cato` in settings, then the flag can be set.

## Recent debates feed, ContinueDebate & Desk feed profile (9 Dec 2026)

- **Debates discovery & continuation**: `recentArguments(db, limit)` (`src/lib/entities/store.ts`) surfaces recent public multi-voice `/argument/[id]` threads on `/who`; `src/app/argument/[id]/ContinueDebate.tsx` lets any reader add a new public figure or outlet replying to any turn directly on `/argument/[id]`.
- **Desk feed profile**: `/desk` (`src/app/desk/page.tsx`) now displays the signed-in reader's saved places (linked to `/?place=<code>`), topics, custom RSS feed count, and default lens with a shortcut to `/settings`.

## Place editions, custom studio premises & turn-by-turn Listen mode (8 Dec 2026)

- **Place editions & Voices by place**: `/` (`src/app/page.tsx`) and `/who` (`src/app/who/page.tsx`) support `?place=<code>` one-tap edition bars. `listProfiles` (`src/lib/entities/store.ts`) derives `places` via `placesOfProfile` (`src/lib/places/catalog.ts`) from stored Wikidata `P17`/`P27` facts and multilingual descriptions.
- **Custom editorial premise**: `Voice` (`kind: 'perspective'`) in `src/lib/config/rewrite-modes.ts`, `src/lib/rewrite/run.ts`, and `RewriteStudio` accepts an optional `custom` premise (8–240 chars) shown verbatim in `rewriteLabel`.
- **Listen mode**: `src/app/_components/audio/ListenPlayer.tsx` adds multi-speaker Web Speech playback to `/argument/[id]` debates and `RewriteResultView` in `en`, `de`/`de-CH`, `fr`, and `ru`.

## Reader profile, regional wires & Russian (`ru`) support (8 Dec 2026)

- **Reader interests without a migration**: `src/lib/follows/store.ts` (`FOLLOW_KINDS`) now stores `'place'`, `'topic'`, `'feed_lang'`, `'feed_url'`, and `'lens'` alongside `'profile'` in `follows` (`deleteAccount` already deletes all `follows` rows per account). Managed via `/api/profile/interests` (custom `feedUrls` SSRF-validated via `validateFetchTarget`), `/api/places/search` (`src/lib/places/catalog.ts`, Solon places SSOT at `solon.orangecat.ch/api/v1/places` with `CORE_PLACES` fallback), and `src/app/settings/FeedPreferences.tsx`.
- **Wire & Home personalization**: `WIRE_SOURCES` (`src/lib/wire/load.ts`) is tagged by `place` and `language` with verified multilingual feeds (`RTS Info`, `Tagesschau`, `France 24`, `Meduza`, `BBC Russian`, `Kommersant`) and boosts matching places/languages and custom RSS URLs. `src/lib/home/cards.ts` uses `\p{L}\p{N}` folding so Cyrillic/Unicode titles and names match properly. Signed-in `lens` initializes `RewriteStudio` via `defaultLens` on `/r/[id]` and `/analyze`.
- **Russian (`ru`, `/ru`)**: full UI + report language parity (`messages/ru.json` checked via `langkit check` with Russian plural rules), `language-check.ts`, `byline.ts`, `perspectives.ts`, `techniques.ts`, `style-presets.ts`, `entities/profile.ts` Cyrillic `MEDIA_WORDS`, and `/ru` proxy routing.

## Model transparency, localized profiles, track records & flexible outlets (8 Dec 2026)

- **Model transparency**: `src/app/_components/models/ModelCredit.tsx` links every reading (`ReportView`), rewrite/response (`RewriteResultView`), investigation draft (`VersionHistory`), and article-chat reply (`/api/article-chat` + `ArticleConversation`) to `/models/[slug]`. `/models/[slug]` now uses `uiLocale()` + `pagesCopy`.
- **Voices & track records**: `/who/[qid]` is localized via `uiLocale()` (`whoCopy().detail`, `profileCopy`, `claimCopy`). `profileTrackRecord` (`src/lib/entities/store.ts`) computes factual claim/figure/technique counts across public readings; `recordCitedPositions` (`src/lib/claims/voice.ts`) extracts `cited` positions from public readings in `attachReportProfiles` and feeds them to both person and outlet simulations.
- **Flexible outlets & direct debates**: `RewriteStudio` + `/api/rewrite` + `rewrite-modes.ts` support any named outlet beyond `STYLE_PRESETS` (with Wikidata resolution and profile linking). `/who` now includes `DebateLauncher` (`src/app/who/DebateLauncher.tsx`) to launch a two-voice `/argument/[id]` thread from a headline or URL.
## The site redesign: photograph, editorial pages, the reader's language everywhere (6 Dec 2026)

Supersedes the locale line above: `uiLocale()` now reads the `bl_lang` cookie
first (set by `/api/locale?to=…&next=…`, the language row and `/de`, `/fr`,
`/en` prefixes via `src/proxy.ts`), then Accept-Language. The row
(`_components/SiteLanguages.tsx`) is plain anchors on purpose: next/link
prefetched `/api/locale` and switched the language unasked (`src/proxy.test.ts`).

- **Direction**: `docs/design-contract.md` + `scripts/design-check.mjs` (15
  checks). The serif display face is only inside `.editorial` (home, About,
  Method); the single gradient is the photo scrim role (`--scrim`); night
  primitives pass AA. Editorial pages share `_components/editorial/`
  (`EditorialHead`, `Figure`, `Numbered`, `EnglishOnly`, `NextStep`).
- **Pictures**: `src/lib/content/photos.json` is the registry (title, maker,
  date, licence, source page, crop). `src/lib/media/s3.ts` signs R2 reads
  (SigV4, pinned vector in `s3.test.ts`); `/media/...` serves them;
  `scripts/media-render.mjs` / `media-upload.mjs` make and upload the
  640/1280/1920 AVIF/WebP set (PHOTOS_S3_* names; never run from a lane with
  real credentials). Until the bucket env is set the pages use the local
  files.
- **Writer pictures**: `/api/images/upload` (`lib/media/upload-handler.ts`):
  signed in, alt text required, 5 MB / 8000 px, first frame, EXIF stripped,
  10/h and 20/day per account. Answers 503 "not switched on yet" without the
  bucket or `BETTER_AUTH_SECRET`.
- **Voices**: a simulated voice is "{name}, simulated" everywhere through
  `voiceLabel` / `<VoiceName>` (`lib/voices/label.ts`); the bare word lives
  in one message, `voice.simulatedTag`; `label.test.ts` bans the old forms.
- **Desk**: `/desk` is a dashboard (Readings, Writing, Following, then claims
  and investigations); `readingsOfAccount` in `lib/reports/store.ts`.
- **Moved**: `/workspace` → `/tools` (308). Footer has no repository link
  (private repo, 404 signed out).
- **Plan slot**: `_components/PlanSlot.tsx` renders nothing until accountkit
  /paykit ship the plan component (fleet OPEN-ASKS row 16).

Still English: the profile page body (`/who/[qid]`), the `/who` index, the
writing tools' Speak/Improve/Photo/Chart panels, privacy/terms/white paper
(marked `lang="en"` with a notice). Next: those surfaces; R2 public domain
and the upload env, which are the operator's.

## A role word is no author (6 Dec 2026)

`cleanByline` drops an author that is only a role word ("auteur", "Autor/in", "Redaktion"; `authorName` in `src/lib/analysis/byline.ts`), at make, load and show. Not done: reading a visible "Autor:/Von:/By:" line from the page text when metadata names nobody.

## One action per screen, chrome in the reader's language (6 Dec 2026)

Home (`src/app/page.tsx`, `today.module.css`): the hero's link box is the only
primary action; the design check pins that. Header (`_components/Chrome.tsx`):
sitekit masthead with `tabBar` and flat `navItems`, no `navGroups` (groups
always render a menu button); `globals.css` starts sitekit's desktop nav at
48rem. Site words are `messages/*.json` → `site` (`siteCopy(locale)`); the
locale is `uiLocale()` (`src/lib/i18n/ui-locale.ts`, Accept-Language, no
cookie), read in the root layout, the home page and `/analyze`. A report's
words stay `reportCopy(result.language)`. Readings: `ReportView` takes
`panels` (folded `Disclosure`s, mounted on open) and `developer`. Deleting a
reading: `deleteReport` in `lib/reports/store.ts` (creator = the account whose
done analyze job saved it uncached; `madeReport` reads the job before and
after `scrubReadings`, which keeps `{ savedId, cached }`; a job scrubbed
before that has no mark, there the first done job for the reading counts).
Next: `<details>` blocks need bip-kit's
parser and chatkit's Markdown first; image upload needs the bucket env names.

## Errors in the page's language (6 Dec 2026)

A route refuses with `error: { code, message, ...params }`; the page shows
`errorText(error, language, fallback, status)` (`src/lib/client/api-error.ts`),
worded from `messages/*.json` → `errors`. A new code needs a message there and
an entry in `KEY`; `api-error.test.ts` scans the routes and fails on a code the
page does not know. Pass the language the surrounding words are in (the UI
locale on `/analyze`, `result.language` inside a reading). Source failures
carry a `cause` (`SourceCause` in `lib/analysis/source.ts`). The home link box
sends `lang` (`ReportLanguageChoice`), read by `/analyze` as the initial choice.

## Signed-in writer path (12 Nov 2026)

Drafts: `src/app/write/Composer.tsx` restores a local draft only when this tab
wrote it (`sessionStorage` mark `biaslens:draft-tab:<key>`, set on every local
save and on the unmount flush); otherwise it offers Resume / Start empty and
pauses local saving until the choice. Link-buttons: `src/app/globals.css`
(`a.bb-button--primary`) beats the link reset; `scripts/design-check.mjs`
guards it. `/privacy` and `/terms` state only what the code does — change them
with the behaviour. The sign-in button grouping is accountkit's (`OidcButtons`)
and the consent links are OrangeCat's client spec (`scripts/oauth/client-specs.ts`
in `bitbaum/orangecat`); both are separate pull requests in those repos.

## Words in message files (1 Dec 2026)

Every word is in `messages/en.json`, `de.json`, `fr.json` (ICU), checked by
`pnpm run check:messages` in `verify`. `src/lib/config/copy.ts` builds the
tables the app reads (`reportCopy(language)` …) from them; a function's
argument names are in `messages/_args.json` (`copy-parity.test.ts` checks
they match the messages). Write `{product}` for the product's name and
`{xGiven, select, yes {…} other {}}` for a part that may be empty. A new
sentence: add it to all three files, and to `_args.json` if it takes
arguments; the interface in the `*-copy.ts` file gives it its type.

## A simulation page in one language (1 Dec 2026)

`/who/[qid]/as/[id]` takes its language from the simulation (`pageLanguage`,
same rule as the text: Swiss spelling for a .ch source) for every word on it,
its metadata and `<main lang>`. Its words are `rewriteCopy(...).page`; the
holder's tools are `voiceCopy(language)`, now en/de/de-CH/fr. The `/voice`
page itself is still English, like the rest of the profile pages.

## Languages on langkit (30 Nov 2026)

`src/lib/config/languages.ts` builds the language list with
`@bitbaum/langkit` (`defineLanguages`, `pickLocale`); `localizeSpelling` and
the copy tables' `swiss()` are langkit's respelling. The reader's chosen
report language is `localStorage['biaslens:report-language']`
(`AnalyzeWorkspace`). The words are in `messages/*.json` (see below).

## The name in one place (30 Nov 2026)

`src/lib/config/brand.ts` holds the name, mark, domain, tagline, description
and contact (`DEFAULTS`), and `userAgent()` for every outgoing fetch. Write
`BRAND.name` (in a template or JSX), never the name itself:
`brand.test.ts` fails on a written-out name in `src` outside comments and log
lines. Each `NEXT_PUBLIC_PRODUCT_*` variable is read by name on purpose, or
client components would not see it.

## Write it again (30 Nov 2026)

`RestyleBar` (`src/app/_components/voices`) sends `restyle: { rewriteId, how }`
to `POST /api/rewrite`. The route takes the voice, form and length from the
earlier text (`shorter` → short, `longer` → full), checks the person again,
and queues it like any simulation; `RESTYLE_INSTRUCTIONS`
(`src/lib/config/rewrite-modes.ts`) is the only wording the model gets, and
the draft goes in as `restyle` on `RewriteInput`. The new text keeps
`revisesId`; the simulation page links back to it.

## Jobs and allowances (30 Nov 2026)

`POST /api/rewrite` does every check in the request (reading, person,
correction, opt-outs), builds a `RewriteContext` (plain data, no keys) and
queues it: `enqueueJob` then `ensureWorker`, answering 202 `{ job }`. The
worker (`src/lib/jobs/worker.ts`) runs in the app's process, two loops,
started on first use by that route and by `GET /api/jobs/<id>` (so a waiting
page restarts it after a deploy); `BIASLENS_WORKER=0` turns it off.
`claimNextJob` uses `FOR UPDATE SKIP LOCKED` with a three-minute lease; a job
is tried at most twice. The model work itself is `executeRewrite`
(`src/lib/rewrite/execute.ts`), shared with the inline path for a reader's own
key. Clients use `requestRewrite` (`src/lib/client/rewrite-request.ts`), which
follows the job and returns the old response shape. Allowances:
`lib/jobs/allowance.ts` (`ALLOWANCE`), counted from `Job`, failed jobs not
counted. Why not limitkit for this: its `Store` is synchronous, so it cannot
read Postgres without changing the package. Started from `instrumentation.ts`
first, the worker sent the dev server into a reload loop; starting on first
use avoids that. Walked locally: 202, the worker took the job, the model call
failed (placeholder key) and the page and `/api/jobs` reported it plainly.
A successful run on a real model has not been seen.

## A reading's first screen (30 Nov 2026)

`FirstScreen` (`src/app/analyze/report`) sits right under the masthead of
`ReportView`: the top three of `rankFindings` (the reply card's ranker, so
both agree), then `AskVoice` for `answerers(report)` (named people among the
voices, deduplicated, at most four) when `reportId` is passed (saved readings
and fresh ones once saved), then the reply action and "The full reading".
"Show the passage" appears only where the passage is marked in the text,
which a saved reading does not keep; it was not walked on a fresh analysis.

## Readings as jobs (30 Nov 2026)

`POST /api/analyze` checks the input, then, with a database, queues a `Job`
of kind `analyze` (202 `{ job }`); the worker runs `analyzeArticle` with
`analysisDeps` (`src/lib/analysis/execute.ts`, shared with the no-database
path) and writes the stage to `Job.stage`. `useAnalysis` follows the job with
`followJob` (`src/lib/client/jobs.ts`, also used by `requestRewrite`).
`finishJob`/`failJob` clear every job's input; `scrubReadings` cuts a done
reading's result to `{ savedId }` once `GET /api/jobs/<id>` has delivered it
and, in the worker loop, after an hour. Allowances per kind: `ALLOWANCES`.
Walked on a production build at 390px: queued, done, report on the page,
input `{}` and result scrubbed. A reading on a real model through the queue
was not seen (the free budget was spent that day; the walked reading was a
cache hit).

## Landing after the account pages (1 Dec 2026)

`AccountScreen` falls back to `/who/new?welcome=1` for sign-up and `/desk`
for sign-in when there is no `next`. `AccountPanel`'s `homePath` (one address
for sign-out and deletion in accountkit) is `/account/left`. Forms with links
use `noValidate` and `badLink` (`src/app/who/new/CreateProfile.tsx`). A
separate address for deletion would need accountkit (the kits session).

## Own AI voice (1 Dec 2026)

The rewrite route accepts a voice whose `qid` is a local id only for an own
profile and only from its holder; it sets `RewriteContext.held` unless
`Profile.autoPublish`. `Rewrite.held` texts are excluded by
`profileMaterial`, `feedFor`, `argumentOf` and the `/who` counts, and the
simulation page, its metadata and its share image answer not found to anyone
but the holder. `setApproval` flips `held` for own profiles; `setAutoPublish`
(voice API action `autopublish`). `/r/[id]` offers `AskVoice` with the own
profile's qid. Migration 0021.

## Waiting for a stronger voice (1 Dec 2026)

`strongVoiceAvailable` (`voice-chain.ts`; `VOICE_LAST`, `SHORT_TEXTS_ONLY`)
decides whether a person's voice may be written now. The rewrite handler in
`worker.ts` throws `JobDeferred` for up to `HOLD_MS` (4 min) when only weak
links are out of cooldown; `runOne` calls `deferJob` (queued, `lockedUntil`
45 s ahead, attempt given back, stage `waiting_for_model`), and
`claimNextJob` skips queued jobs whose `lockedUntil` is in the future. The
page shows `by.waitingForModel` through `waitMessage`. `engagesEarlier` now
matches a sentence of the earlier text by six-letter stems.

## Own and started profiles (1 Dec 2026)

Plan: `docs/plans/2026-12-01-own-profiles.md`. Ids: `PROFILE_ID` accepts a
QID or a local id `L` + letter + 11 (`newLocalId`); `QID` is kept where a
Wikidata item is required. `Profile.origin` wikidata | self | reader,
`createdBy`, `sources` (migration 0020). `createSelfProfile` adds a verified
`ProfileClaim` with method `account` (no address); `verifiedClaim` accepts it.
`startReaderProfile` reuses `checkSource`. `mergeProfile` relies on the
cascading foreign keys of ProfileLink, ProfileClaim and Position, and moves
`Follow.target` and `Rewrite.voice.qid` itself; `aliasOf` redirects old ids on
the profile page. APIs: `/api/profile/own`, `/api/profile/start`; the
suggestion API is gone (the `ProfileSuggestion` table stays for old rows). A
local profile is never refreshed from Wikidata and has no works, readings or
simulations sections yet.

## Names of profiles (1 Dec 2026)

`getEntities` asks Wikidata a second time (`props=labels`, no language filter)
for items without a label in the reader's languages or `mul`, and takes en,
de, fr, it, es, then any. `listProfiles` skips rows whose label is a QID;
`loadFreshProfile` treats such a row as stale.

## Own AI voice and reading language (1 Dec 2026)

`RewriteContext.privateVoice` (set by the rewrite route for an own profile) swaps the person rules for "not a public figure, only these positions" and skips `stanceCheck`; `privateVoiceReady` refuses the request (`no_positions`) until the holder stated one. The positions used are kept in `voiceNotes.from` and listed on the draft. After the account page: sign-out goes to `/account/left`, deletion to `/account/left?deleted=1` (accountkit `homePath` and `deletedPath`). `analysis/language-check.ts` (`wrongLanguage`) is the second check in `askValidated`, after the vocabulary; a false positive or miss seen live goes into `language-check.test.ts`.

## Ties (prompt rewrite@1.15, 1 Dec 2026)

`personTies(qid)` (`entities/wikidata.ts`) searches `haswbstatement:P112=Q…|P169=…|P488=…|P3320=…|P127=…` and reads which property each found item names the person in; cached 24 h, empty on any failure. `tiesLines` writes them for the card. The rewrite route reads them (6 s at most) beside the profile; they go into `personCard` (first lines), `RewriteContext.personTies`, the TIES prompt rule and the stance pass. Wikidata rate-limits this container (429), so the lookup is tested with a fake fetch; the live server reaches it. Eval cases may carry `expects` (a stance in plain words); the judge returns `expected` and a `false` fails the run.

## Replies and denials (prompt rewrite@1.14, 1 Dec 2026)

`engagesEarlier` (`own-record.ts`) checks a reply's first paragraph; a miss
adds a rule to the one revision in `writeRewrite`. The stance pass gets the
answered text. `selfDenials` is a list of patterns (`DENIALS`) per language,
each within one clause; add a case to `own-record.test.ts` for every false
positive or miss seen live. Eval reply cases: `replyTo` on a voice in
`eval/voices.json`; the earlier text comes from the same run or is written
first. Groq's qwen3.8-27b: 1,000 output tokens a minute, below a full text's
2,400, so `VOICE_ORDER` puts it first only to the benefit of short texts.

## Examine pending state and byline (2 Dec 2026)

Home link box: `src/app/_components/examine/ExamineForm.tsx` (`next/form`,
own `pending` state, `shouldSubmit` refuses a second submit) with
`ExamineButton` (spinner, `aria-busy`/`aria-disabled`); headline links are
`ExamineLink` (`useLinkStatus`). `src/app/analyze/loading.tsx` makes the
switch to `/analyze` immediate; the heading both share is `analyze/hero.ts`.
Byline: `src/lib/analysis/byline.ts` (`cleanByline`, `bylineDay`,
`formatByline`) runs in `analyzeArticle`, in `toSaved` (every stored reading
loaded, so old "unknown" values are cleaned on read) and in `ReportView`.
`pageMetadata` reads VideoObject `uploadDate` and more date/author tags.

## Shorter reading (1 Dec 2026)

`ReportView` keeps `full` state: closed until the button, `show()` (a
finding's passage) or a hash starting `#full-reading` / `#report-` opens it
(also on `hashchange`). The folded part is `#full-reading-body`; the heading
`#full-reading` stays so the first screen's link works. Words:
`report.first.moreHint`, `report.first.showFull`.

## Following (1 Dec 2026)

`Follow` table (migration 0019; kind `profile`, target a QID; unique per
account). `setFollow`, `followedProfiles`, `feedFor` in
`src/lib/follows/store.ts`; the feed reads `ProfileLink` rows of followed
profiles from the last 60 days (public readings, texts not withdrawn).
`POST /api/follow {qid, follow}`; `FollowButton` on the profile page; the
feed is a server section on `/desk`. Deleted with the account. Topics are
not followable yet (no topic table).

## A voice answers a voice (prompt rewrite@1.13, 1 Dec 2026)

`POST /api/rewrite` takes `inReplyTo` (a rewrite id on the same reading;
response form; person or outlet voice). The route refuses a withdrawn, own
(non-simulated) or same-voice target, and puts `answering` ({name, title,
text}) and `inReplyToId` on the job's context; `writeMessages` shows the text
between `<<<ANSWERING` markers. `argumentOf` (`src/lib/entities/store.ts`)
walks up to the first text and collects answers breadth-first (60 texts, 12
levels). Pages: the simulation page (reply line, answers, link) and
`/argument/[id]`. `AskVoice` takes `inReplyTo`. Step 5 of
`docs/architecture/voices-system.md`, on `Rewrite` until the `Piece` table.

## Voice order and outsiders (prompt rewrite@1.12, 1 Dec 2026)

`voiceOrder` in `src/lib/ai/voice-chain.ts` sorts the free chain for
simulated voices by `VOICE_ORDER` / `VOICE_LAST` (model ids); unknown models
sit between. Readings and neutral rewrites keep ai-kit's order. When
`passagesAbout` finds nothing on the speaker, `perspective` gives the OUTSIDER
rule instead of CHARGES. `speaksForOthers` in `voice-eval.ts` is reported in
the eval summary; the new case is `carney-davos--blocher`. Groq's qwen3.8-27b
allows 1,000 output tokens a minute, so a full text often falls to the next
model; the cooldown handles that.

## Profile kinds (1 Dec 2026)

`ProfileKind` in `src/lib/entities/profile.ts`: person, outlet, organisation,
country. `kindOfEntity` reads P31 against fixed type lists (no subclass walk:
an item typed only as a rare subclass is "other kind"); `resolveProfile`
takes the stored `kind` on refresh so an outlet never turns into an
organisation. Properties per kind are in `PROPERTIES`; labels in
`profile-copy.ts`. `asProfileKind` maps stored rows. The profile page hides
works for countries, and readings and simulations for organisations and
countries.

## Ask about a passage (1 Dec 2026)

`/api/article-chat` takes either `{text, sourceDigest}` (the analysis page) or
`{reportId}`; with an id it calls `articleText` (`src/lib/reports/article-text.ts`),
which re-reads the article and accepts it only if its sha256 matches the
reading's. The rewrite route uses the same helper. `AskPassage` sits in an
opened note when `AnnotatedText` gets `askReportId` (the simulation page sets
it when the reading has a URL). `/who?find=` pre-fills and runs the search.

## Person card (prompt rewrite@1.11, 1 Dec 2026)

`personCard` (`src/lib/rewrite/person-card.ts`) writes the public record of a
person from a stored `Profile` (P108, P39, P106, P102, P463 and the Wikipedia
opening). The rewrite route reads it from the stored profile or, when there is
none, with `resolveProfile`, and puts it on the job's `RewriteContext` as
`personRecord`; `writeMessages` and the stance pass show it as data. Jobs
queued before this have no `personRecord` and run as before.

## Find or add a profile (1 Dec 2026)

`findProfiles` (`src/lib/entities/find.ts`) searches Wikidata and splits
matches with `offer`: a person or outlet with a Wikipedia article is offered;
the rest are listed with a reason. `GET /api/profile/find` searches; `POST`
re-checks the rule and calls `ensureProfile`, after which the profile page
fills itself (`loadFreshProfile`). `suggestProfile`
(`src/lib/entities/suggest.ts`, table `ProfileSuggestion`, migration 0017)
opens each link with `readSource` and stores what it read; `namesPerson`
needs every part of the name, in order, as whole words, so "Draeger" does not
match "Dräger". Nothing publishes a suggestion yet. This container's address
gets 429 from Wikidata after a few requests; the live server does not.
Plan with edge cases: `docs/plans/2026-12-01-profiles-and-truth.md`.

## Profile pictures (1 Dec 2026)

`commonsImage` (`src/lib/entities/commons.ts`) turns Wikidata's P18 (or P154
for an outlet) into a `Special:FilePath` link at a width and the file's page.
It is stored in the cached record as `Profile.image`; older records have none
until refreshed. The profile page shows it with a plain `<img>` (one lint
warning, as on the investigation pages). `GeneratedImage` rows are still
base64 in Postgres; moving them to object storage is open.

## Model pages (1 Dec 2026)

`src/lib/config/models.ts` is the list of models with a page: every field was
read on `MODELS_READ` from the listings in `sources` (Hugging Face API for
publisher, licence and date; OpenRouter's catalogue for size). `modelProfile`
matches a stored `Rewrite.modelId` however the provider wrote it. Pages:
`/models` and `/models/[slug]`. The simulation page shows the model line when
`modelId` is set. When ai-kit's free chain changes, add the new model here
with its sources; `models.test.ts` expects at least six of the chain's models
to have a page. `cohere/north-mini-code` and `openrouter/free` have none.

## Ways to check (1 Dec 2026)

`AnnotatedText` takes `speaker`, `articleUrl` and `readingPath`; an opened
note then shows links built by code (`lookUpUrl`: a DuckDuckGo search for the
name and the passage's first ten words). The simulation page links the
article's title to `reportUrl`, else to `/r/<id>` when the reading is public.
A pasted text has neither. Not walked in a browser.

## Who the person is (prompt rewrite@1.10, 1 Dec 2026)

`selfDenials` and `pointByPoint` in `src/lib/rewrite/own-record.ts` run in
`writeRewrite` after the own-record check: a first-person denial of a job,
role, membership, involvement or knowledge, or a rebuttal by numbers, sends
the draft back once (`Revision.rules`). A denial that stays throws
`RewriteFailure`: nothing is published. `checkedOthers`
(`src/lib/rewrite/others.ts`, called in `execute.ts`) keeps a suggested voice
only if `checkPublicFigure` finds it, and replaces the model's `why` with the
Wikidata description and link (`SuggestedVoice.qid`, `.source`). Wikidata has
no employer for Laura Rudas, so facts from Wikidata alone would not have
caught her case; the article's own account is the source. Not run on a real
model.

## Account deletion (30 Nov 2026)

`onAccountDeleted` in `src/lib/auth.ts` calls `removeAccountData`
(`src/lib/accounts/delete.ts`) after AccountKit has deleted the account. It
takes approvals off with `revokeClaimAsWrong` (labels written again by code),
deletes own answers (`owner@1`), positions by the account, claims, texts with
`simulated = false` it brought, comments, written articles (comments under
them cascade) and `Job` rows with `requester = account:<id>`. Simulations it
asked for keep their text with `authorId` null. A throw is logged by AccountKit
and does not undo the deletion; rerunning finishes. Tested on PGlite
(`auth.integration.test.ts` drives `/delete-user`); not walked in a browser.

## Own record (prompt rewrite@1.9, 30 Nov 2026)

A person simulation may not state figures from the speaker's own record that
the article does not report. The prompt says so (`OWN RECORD` in
`src/lib/rewrite/run.ts`). Then `ownRecordFigures` in
`src/lib/rewrite/own-record.ts` checks the draft: a first-person sentence with
a number the article lacks, or "tripled"/"doubled", sends it back once with
those sentences named. The notes pass (`voiceNotes`) throws when its answer
is cut off, malformed or holds nothing usable, and is then tried once more;
it has 2,400 output tokens (1,000 cut German notes off). A person text with
no notes says so (`notes.missing` in rewrite-copy). Not yet
measured on a real model: the free budget was spent. The eval stops at
`EVAL_TOKEN_CAP` (default 30,000 tokens) or at the first daily refusal, so it
never drains the key the live site uses.

## Voice eval (30 Nov 2026)

`pnpm run eval:voices` (`eval/voices.eval.ts`) pairs each article in
`eval/voices.json` with its voices, reads each article once, writes the
simulation as production does (`voiceChain`), then `measure` (code) and a
judge (`judgeMessages`, `parseJudgement` in `src/lib/rewrite/voice-eval.ts`).
Output: `eval/out/voices/<prompt>/` (ignored); keep a summary in
`eval/baselines/`. In this cloud container Node's fetch needs
`NODE_USE_ENV_PROXY=1` and `GROQ_API_KEY=proxy-injected` (the key is a
network secret on the environment). The free Groq key is shared with the live
site: it ran out on 30 Nov at 2 of 14 cases. `EVAL_CASES` picks cases,
`EVAL_PAUSE_SECONDS` paces them, `EVAL_WITH_POSITIONS=1` gives the record as
cited positions.

## My voice (30 Nov 2026)

`/who/[qid]/voice` (holder only; others go to the claim page) lists
`voiceItems` and `statedPositions`. On a simulation, `HolderTools`
(`src/app/_components/voices`) replaces the plain text for the holder:
`AnnotatedText` with `onCorrect`, then approve, change, answer.
All effects live in `src/lib/claims/voice.ts` and check the claim themselves:
`setApproval`, `publishOwnAnswer` (the only writer of `owner@1` texts),
`withdrawPosition`, `recordPosition` (`stated` only for the holder),
`promptPositions` (stated and cited, never changed), `revokeClaimAsWrong`.
Labels come from `labelFor` and are stored with the text; change a state,
store its label again. A holder's change goes through `POST /api/rewrite`
with `correction` (an empty `quote` means the whole text, holder only); the
route finds the holder with `verifiedClaim`, passes `correctionByHolder` and
`positions` to the prompt, saves `claimId`, and records the position in
`after()`. `POST /api/profile/voice` takes approve, unapprove, answer and
withdraw-position. An own answer is tied to the profile as `answered`.
Walked at 390px locally: approve, own answer, the voice page, a stranger
(no tools, `/voice` sends to sign-in, the API refuses). The change path was
not walked to a result: it needs the model chain.

## Claiming a profile (29 Nov 2026)

`/who/[qid]/claim` and `POST /api/profile/claim` (`start`, `check`, `revoke`).
Rules both sides share are in `src/lib/claims/rules.ts` (browser-safe); the
checks in `proof.ts` (server only: it imports ai-kit's fetch guard); rows in
`store.ts`. `checkClaim` is the only path to `verified`: the address is on the
Wikidata item now, was on the revision current 14 days ago (`listedAt`), and
carries the code (`checkXPost` through `publish.x.com/oembed`, or
`checkWebsite`: the well-known file or a meta tag, never the page body).
`isVerifiedOwner(db, qid, accountId)` is the gate for everything an owner may
do next. `Position` (same migration, 0013) is empty. Known limits: an X name
that the public record still lists but someone else now holds would pass;
Wikidata edits older than 14 days are trusted; the profile shows the proof,
not the account. Walked locally on a 390px screen against the real Wikidata,
X and a real site up to every refusal; the verified screens were seen by
setting the row by hand, and no real owner has claimed anything.

## Voices from history; journal cross-post (29 Nov 2026)

`Voice.died` (person voices) is set in `POST /api/rewrite` from Wikidata's date
of death (`yearOfDeath`, also returned by `checkPublicFigure`); the request
parser never reads it. It adds the `HISTORIC` line to the person prompt and
selects the `personHistoric` label. A profile of someone who has died must not
be claimable. `GET /api/blog/[slug]` serves bip-kit's `sharedArticle`; the
post page links to OrangeCat's composer with `crossPostUrl`.

## Free AI capacity (30 Nov 2026)

`src/lib/ai/capacity.ts` reads the memory ai-kit keeps for the process
(`sharedTurnMemory()`, see "One door for every model call" above); it kept a
cooldown of its own until 28 Dec 2026. `minutesUntilCapacity(error)` turns an
all-rate-limit `ChainExhaustedError`, or a `TurnUnanswered` that is `crowded`
with no model asked, into the reader's message (analyze route,
`rewriteError`). `freeCapacity()` feeds `/api/health` (`freeAi`) and
`/numbers`. Whether the box has an OpenRouter key (the second free provider)
shows in `freeAi.providers`; without it, Groq's limit is the whole free
capacity. A new model call must use `ask()`.

## Who made a simulation (29 Nov 2026)

`Rewrite.authorId` (migration 0012) is the accountkit user who asked for or
brought the text, read with `getSession()` in `POST /api/rewrite`; null when
not signed in. `profileMaterial` and `getSimulation` join `users` for the
name. `AskVoice` (`src/app/_components/voices`) writes the next voice's answer
from a simulation's page. The target model and the order of the remaining
steps are in `docs/architecture/voices-system.md`.

## Sharing and the menu (29 Nov 2026)

`src/app/_components/share/ShareBar.tsx` is the one share control (system
sheet with the card image where the device takes files, else copy link;
networks behind a disclosure, list in `share/networks.ts`, also used by the
reply `SharePanel`). Simulation and profile pages have `opengraph-image.tsx`
built with `renderCard`; a simulation's card leads with "AI simulation · not
written by …" and its share text comes from `rewriteCopy().shareText`. The
menu and tab bar are configuration in `Chrome.tsx` (sitekit renders them);
specialist tools are linked from the footer only.

## Ready for users (29 Nov 2026)

Plan and definition of ready: `docs/plans/2026-11-ready-for-users.md`. Built so
far: the home hero with a GET form to `/analyze?u=`, `/about`, `src/app/robots.ts`
and `sitemap.ts`, and usage counts (`src/lib/usage/store.ts`, table `UsageDay`,
migration 0011; `count()` never throws and is called in `after()` from the
analyze and rewrite routes and inline from replies). `/numbers` shows 30 days.
To count a new action, add it to `USAGE_EVENTS` and call `count`.
## Written elsewhere, published here (29 Nov 2026)

`POST /api/rewrite` takes two more shapes for a person's response.
`exportPrompt: true` returns the write prompt as one plain text
(`exportPrompt` in `src/lib/rewrite/run.ts`; no model call, nothing saved).
`supplied: <text>` runs `acceptSupplied`: `formatSupplied` (pure, tested),
a `supplied` check pass on the chain the reader is entitled to, then the
`basis` notes; it saves with `promptVersion` `supplied@1`, no model id and the
`personSupplied` label. A refusal is `SuppliedRefused` (422 with the
passages); no verdict from the checker is a failure, never a pass. The check
is a model's judgement and can miss things: the label, the opt-out list and
the challenge link remain the backstop.

## Which model writes a voice (23 Dec 2026)

Owner rule (G, 23 Dec 2026): a non-paying reader costs CHF 0. They get the
free chain, or their own API key. Paid AI on our key runs only for a
signed-in paying subscriber, within that reader's cap.

`src/lib/ai/voice-chain.ts` picks the chain for `POST /api/rewrite` and for
the queued job (`serverVoice` in `src/lib/rewrite/execute.ts`): the reader's
own key (`ownModel` in the request, from Settings; ai-kit `byok`, checked by
`POST /api/ai/own-model`), else a paid model the server names **only when
`isPayingSubscriber` is true**, else the free chain. Env flags alone never
put a non-payer on the paid model. `src/lib/ai/paying.ts` is the check:
BiasLens has no paykit store yet, and accountkit/limitkit have no plan API,
so it answers false for every account until a pass is sold.

The live values of `AI_PAID_DISABLED`, `BIASLENS_AI_PAID_OK` and
`BIASLENS_DAILY_PAID_*` are not in this repository, the deploy workflow, or
`/api/health`. They are set on the box in `/opt/biaslens/shared/.env` (the
vendor key may sit in `/opt/fleet/env`). `/api/health` on
https://biaslens.orangecat.ch reports free providers only.

To switch on the paid model for simulated voices of paying subscribers, the
box needs:

```
BIASLENS_VOICE_MODEL=<vendor>:<model>        # vendor from ai-kit BYOK_VENDORS
<VENDOR>_API_KEY=<the vendor's key>          # e.g. ANTHROPIC_API_KEY
AI_PAID_DISABLED=0                           # the fleet's kill switch, on when unset
BIASLENS_AI_PAID_OK=1
BIASLENS_DAILY_PAID_CALLS=12                 # one simulation is 3 to 4 calls
BIASLENS_DAILY_PAID_INPUT_TOKENS=75000
BIASLENS_DAILY_PAID_OUTPUT_TOKENS=12000
```

BiasLens's built-in paid allowance is 1 call a day (`@bitbaum/ai-kit`
`APP_DAILY_PAID.BIASLENS`), so nothing is spent until the three
`BIASLENS_DAILY_PAID_*` lines raise it; the fleet's own daily cap (90 calls,
120,000 input tokens across every app) still binds on top. That raised cap
applies only to paying subscribers: anonymous and non-paying rewrites never
enter the paid path, so they cannot consume it. The caps are counted per
process unless the box sets a shared ledger. A per-reader paid cap belongs
with the paykit pass (ai-kit `plan-keys`); it is not wired yet because no
pass is sold. Not yet tried against a real paid vendor from this repo.

Readings (`POST /api/analyze`), article chat, writing assist, form assist,
investigation revise and extra AI lenses use `freeChain('BIASLENS')` only.
AI illustrations (`POST /api/investigations/<id>/images`) bill per picture
when switched on; they now refuse a non-paying caller. Live on 23 Dec 2026
`GET /api/investigations/<id>/images` answered `enabled: false`.

## Simulations that explain themselves (29 Nov 2026)

Plan and rules: `docs/plans/2026-11-voices.md`. A person simulation runs up to
four passes (`src/lib/rewrite/run.ts`): `write`, `stance` (would they sign
it; one revision), `write` again if needed, `basis` (`voiceNotes`: positions
with origin and reason, and suggested other voices). Notes are kept only when
their quote is in the text word for word, so the UI (`AnnotatedText`) can mark
the passage. A reader's correction arrives as `correction` on
`POST /api/rewrite`; the route checks the passage is in the earlier text of the
same person on the same reading. Not built: checking "from their record"
notes, response chains, claiming a profile, position memory.

## Profiles with a page (29 Nov 2026)

`/who` lists every profile; `/who/[qid]` is one. Identity is the Wikidata item
(`Profile.qid`, migration 0009), so only a name that resolved to exactly one
public record gets a page. Profiles are created in three places, all through
`src/lib/entities/attach.ts`: the analyze route after a report is saved
(author and outlet, in `after()`), the rewrite route (the simulated person,
whose item the route already checked; a simulated outlet in `after()`), and
`GET /api/profile` when a reader opens a found record. `ProfileLink` ties a
profile to a reading (`author`, `outlet`) or a rewrite (`simulated`).

`src/lib/entities/works.ts` gathers works on three shelves that must stay
apart: authored works (Wikidata `P50`, Open Library by `P648`, own YouTube
channel by `P2397`), addresses from Wikidata identifiers, and Internet Archive
recordings whose title names the person as speaker (`likelySpeaker`; found by
title, said so on the page). Record and works are cached on the row for a week
(an hour if a catalogue was down). Readings from pasted text are unlisted and
not shown on a profile; a simulation is shown, without a link to such a
reading. Profile and simulation pages are `noindex` until someone decides
otherwise. `/who` ties simulations written before profiles existed
(`backfillSimulations`), so no script has to run.

Known gaps, on the roadmap: journalists' articles (no open catalogue lists
them; outlet feeds and sitemaps by byline are the next source), interviews and
podcasts beyond the Internet Archive, people without a Wikidata item, quoted
people (only authors, outlets and simulated voices get a page so far).

## First-time writer path (12 Nov 2026)

A signed-out dogfood found: no Save draft on `/write`, sign-in copy about the
profile, `/desk` stuck on "Loading what you wrote…", unlabeled composer tools
and an unexplained "On more than one wire" row on Today. All five are fixed in
one PR (see `CHANGELOG.md`, "a first-time writer's path"). Server drafts were
already stored (`WrittenArticle.status = 'draft'`); the change is the path to
them and the honest state line (`src/lib/writing/draft-state.ts`). The sign-in
line is chosen from `next` in `src/app/account/purpose.ts`. The desk reads
articles on the server (`src/app/desk/page.tsx`); `GET /api/writing` remains
for other clients. Open: drafts still need a title and some text to save
(validation unchanged), and a signed-in composer does not autosave to the
account — it saves on Save draft.

## WritingKit composer and source rewrite adoption

Implementation branch: `feat/writingkit-biaslens`, starting from navigation release
`91a3819f3dc7799136884ce0809c9c8cfd48a282`. Scope: adopt the verified WritingKit
release in existing composer assistance and source RewriteStudio. Preserve the
current editor/tools, original sources, simulation labels and copied output.
Keep Undo and storage in the composer. Investigation revision writes are a
separate adapter scope: retain their server capability/revision checks and
history; stopping a browser request does not roll back a committed server write.

Acceptance: synchronous overlap prevention, Strict Mode lifecycle, late answers
after manual edit/revert, account/draft/report switches, cancellation followed
by new work, safe Undo after editing and source rewrite option changes. Run the
normal full verify/build/browser gates and existing server conflict/capability
checks, then fleet sweep, deployed receipt and current-artifact journey.
Host adapters are implemented using the verified Git artifact; its compiled
entry matched the tagged source. Full verify passed (211 tests in 42 files plus nine design checks), the
production build passed, and the controlled browser lifecycle suite passed at 320/390/834/1440px, including an abort-ignoring
provider, Strict Mode, edit/revert, safe Undo, account/draft/report switches,
latest anonymous-draft handoff and labelled source-copy preservation. Friendly
network-error/retry and instruction-edit coverage also passed. The screenshot
fixture exposed the existing client-input import of a server store; PUBLIC_ID
now has one client-safe producer and the store preserves its public export.
Full local browser smoke passed: 42 page captures, shared shell, existing
investigation journeys and the four-width WritingKit suite. The fixture uses the
complete product stylesheet stack with controlled auth/model/publishing boundaries.
[PR #194](https://github.com/bitbaum/biaslens/pull/194) owns exact candidate CI,
fleet-sweep merge, deployment and served-receipt/journey evidence; inspect it before
resuming. Concurrent ChatKit 0.23.0 (#193) and generated fleet rules (#195)
were reconciled into this candidate; retain both when refreshing it. Local
checks alone do not establish those later stages. Next after this
bounded adoption: the one-loop workspace and a versioned investigation adapter
that reconciles server writes rather than pretending browser abort rolls them
back. Wider one-loop consolidation, Heidi/Loki and physical keyboard/production
publication acceptance remain open.

## Grouped navigation canary

Current candidate uses published SiteKit 0.7.0, tagged at
`28012464359deaec61deee35b81ba6cabfcc0cfe`.
[Release](https://github.com/bitbaum/sitekit/actions/runs/42132915819),
[exact-commit CI](https://github.com/bitbaum/sitekit/actions/runs/42132997173)
and [npm publication](https://github.com/bitbaum/sitekit/actions/runs/42132997593)
passed. The exact-version npm metadata matched that commit and the locked
integrity. Local online installation hit upstream proxy transport errors and
offline installation failed for missing cached metadata. The candidate's normal
online CI installation and full verification passed; its source tree matched the
locally built and browser-tested implementation.

BiasLens supplies descriptive groups; SiteKit owns the disclosure, layout,
keyboard/focus behavior and dismissal. The phone shortcuts use SiteKit SVG
icons. Keep the masthead `tabBar` shortcut off: hiding the grouped menu would
remove destinations beyond the five shortcuts. The footer labels `/workspace`
as “Workspace tools”, matching its destination.

Screenshot review drove shared corrections in
[SiteKit #47](https://github.com/bitbaum/sitekit/pull/47) and
[#48](https://github.com/bitbaum/sitekit/pull/48): align desktop panels with the
header frame, avoid clipping narrow account popups, and preserve nested host
widget styling. Consumer checks measure actual AccountKit popup bounds and row
anatomy in both account states at 320/390/834/1440px. The signed-in menu fixture
is controlled; it is not a real production sign-in or physical-keyboard test.

Browser screenshots use Playwright against the production build with the same
page list, dimensions and PNG checks after the Chromium CLI capture timed out.
The harness owns its Next process directly so cleanup stops the server.
Generated browser evidence stays out of source formatting and Git.

Source preserves the writing-tools/comments work from #189 and the published
package floors from #190/#191. [PR #192](https://github.com/bitbaum/biaslens/pull/192)
is the authority for current candidate, merge and deployment evidence.
[Candidate CI](https://github.com/bitbaum/biaslens/actions/runs/42134378213)
passed online frozen install, full verify (211 unit tests in 42 files plus nine
design checks) and production build.
[Browser CI](https://github.com/bitbaum/biaslens/actions/runs/42134378714)
passed both screenshots/user flows and the database-backed account lifecycle.
Corrected desktop, phone and 320px account-menu screenshots were inspected;
local production-build browser checks also passed. Later documentation-only
commits retain normal required checks. A source commit or PR merge alone does
not establish deployment: check the PR's served receipt and current-artifact
journey before treating the canary as deployed.
The wider one-loop/WritingKit adoption remains open; follow
[Fleet's content plan](https://github.com/bitbaum/fleet/blob/main/docs/content-workflow-plan-2026-11-05.md)
for Heidi, Loki and cross-product ownership. Private drafts do not synchronize.

## Current state

- Writing tools (`src/app/write/WritingTools.tsx`): Speak (chatkit `useDictation`, server leg
  `/api/transcribe`) → `POST /api/writing/assist` (`src/lib/writing/assist.ts`, ai-kit free
  chain) for draft/improve with Undo; Photo (Commons `PhotoSearch`, inserted as a bip-kit
  figure); Chart (bip-kit `chart` fence); Preview (chatkit `Markdown`). Comments
  (`src/lib/writing/comments.ts`, `Comment` table, migration 0008) under published articles,
  posted through chatkit's `Composer`. Article actions are one shape (`article.module.css`
  `.actionRow`). Browser-tested locally: toolbar, chart render, comments post/remove, phone.
- Writing (`src/lib/writing/`, `src/app/write/`, `src/app/articles/`, `src/app/api/writing/`):
  account-backed written articles (`WrittenArticle`, migration 0007) with drafts, responses
  (`respondToId`), the headline a piece is about (`sourceUrl`/`sourceTitle`) and the author's
  examination (`reportId`). `trendingTopics` (`src/lib/writing/trending.ts`) finds subjects
  shared across wires for Today and the composer. A nameless account sets its byline in the
  composer (`authClient.updateUser`). "Post on OrangeCat" opens
  `orangecat.ch/articles/new?import=<this article's JSON url>`; OrangeCat's composer reads it
  through its own server proxy. Tested end to end in a browser against a local Postgres
  (sign-up → write → publish → share → respond → edit → draft → delete, phone and desktop).

- Responsive rewrite repair: `rewrite.module.css` uses shrinkable grid tracks
  and wraps imported/generated long text; `report.module.css` does the same for
  the annotated source. `scripts/investigation-browser-check.mjs` includes
  long URLs, both phone comparison views, open evidence notes and labelled copy
  output. Run through `pnpm run browser:smoke` against a production build.
  This repair does not complete the one-loop migration or navigation redesign.
- Navigation: `Chrome.tsx` configures SiteKit's grouped masthead, tab bar and SVG
  icons. The package owns markup and interaction; the canary checkpoint above
  records verification and deployment state.
- Shared authoring follow-up: follow Fleet's linked content plan and
  [OrangeCat's writing checkpoint](https://github.com/bitbaum/orangecat/blob/main/docs/development/2026-11-05-writing-handoff.md).
  BiasLens's WritingKit adoption and one-loop consolidation remain open. Keep
  evidence policies, simulation labels, capability tokens and server revision
  checks here. Heidi retains its variety-pack boundary and source provenance.
  This navigation change adds no cross-product draft synchronization.
- Live: https://biaslens.orangecat.ch — demo investigation at
  https://biaslens.orangecat.ch/investigations/demo; a saved test investigation
  with five model-written versions at
  https://biaslens.orangecat.ch/investigations/3iqMy8Z5ro.
- Investigations: claims → study findings (stance, design tier, horizon,
  perspective tag), `compareClaims` (no score), gap suggestions
  (`src/lib/domain/gaps.ts`), one-tap rewrites (`src/lib/investigations/revise.ts`,
  prompt `revise@1.x`) saved as `DraftVersion`s with [E#] citations, a sentence
  diff and a second-pass citation check (`flags`). Flags become "Fix this
  sentence" suggestions.
- UI (`src/app/investigations/`): GapDesk, VersionHistory, ReadingMode,
  EvidenceCards (mark reviewed / dispute, edit token only), EpistemicMap (SVG,
  animated, reduced-motion aware), MethodTimeline, EvidenceCharts (chartkit),
  InvestigationImages + PhotoSearch (Wikimedia Commons, open licences only),
  SuggestSources (OpenAlex/Crossref leads), InvestigationEditor.
- Rewrite studio (`src/lib/rewrite/`): neutral and labelled simulations
  (Economist / FT / Reason voices among presets), fact diff, "what the original
  omitted", optional evidence from an investigation.

- Home is "Today" (`src/app/page.tsx`, `src/lib/investigations/featured.ts`): the page now opens on a public wire (`src/lib/wire/`), then the featured investigation. Featured ids only (`FEATURED_IDS`), never every saved link. Visit streak, follows and edit links live in `src/lib/client/local.ts` (device only).

- Navigation: `src/app/_components/Chrome.tsx` (one list → sitekit `SiteMasthead` + `SiteTabBar`). Pages `/investigations`, `/desk` (`MyDesk`, device-local), `/settings` (`SettingsForm`, `PreferencesApplier` sets `data-text-size`/`data-motion` on `<html>`), `AccountTabs` across desk/settings/account.

- Shared packages extended for this work: `@bitbaum/ai-kit` 1.24 (`/images`, ai-kit PR #108) and `@bitbaum/sitekit` 0.5 (`SiteTabBar`, sitekit PR #41). BiasLens PRs #152–#165.

## Architecture and packages

Next.js App Router, TypeScript strict, Drizzle/Postgres (PGlite in tests),
Vitest. Packages: `@bitbaum/ai-kit` (model calls via `freeChain('BIASLENS')`;
images via `@bitbaum/ai-kit/images` once released), `@bitbaum/chartkit`,
`@bitbaum/design-tokens`, `@bitbaum/accountkit`, `@bitbaum/chatkit`,
`@bitbaum/sitekit`, `@bitbaum/mail-kit`, `limitkit`. Investigations are one
jsonb row (`Investigation` table, migration 0004) with an edit-token hash and
an optimistic `revision` (409 on conflict). Shared provider keys come from the
fleet's `/opt/fleet/env` (Loki `scripts/hetzner/fleet-keys.conf`); never put a
key or a model id in the repo.

## Run and test

`pnpm install`, `pnpm dev`, `pnpm run verify` (format, lint, typecheck,
design check — no raw colours outside `src/app/theme.css` — and tests).
Screenshots: a Playwright helper outside the repo; any headless Chromium at
1366 and 390 px works. PRs auto-merge through the fleet sweep
(`gh workflow run auto-merge.yml` if it stalls); deploy follows on main.

## Known issues

- The sign-in page shows "Continue with OrangeCat" whenever `SIGNIN_*` is set, but Morulia
  (`morulia.orangecat.ch/api/providers`) has no provider switched on yet, so the button dead-ends.
  The fix belongs in `@bitbaum/accountkit` (hide the button when the issuer publishes no
  providers) and in Morulia (paste one provider's keys).
- Writing help answers 503 until the server has an ai-kit key (`GROQ_API_KEY` /
  `OPENROUTER_API_KEY` via `/opt/fleet/env`); the composer says so in words.
- Tab icons are still unicode glyphs; `@bitbaum/sitekit` 0.6 (PR #45) adds `SiteIcon` and the
  masthead `tabBar` prop. Switch `Chrome.tsx` to them when the floor-raise lands.

- The citation check is a model pass: it can miss or over-flag (it flags
  numbers cited to an indicator *definition* finding; the fix is to cite the
  dataset).
- Commons search can return off-topic files; ranking only reorders.
- AI illustrations are built (`@bitbaum/ai-kit/images`, `src/lib/investigations/ai-image.ts`, `POST /api/investigations/<id>/images`, bytes in the `GeneratedImage` table, served at `/api/images/generated/<id>`) but stay hidden until the server sets `IMAGE_GEN_API` and `IMAGE_GEN_MODEL`.
- Version pages show the model run id; times are shown in Europe/Zurich.

## Unverified

Colour-blind contrast of the stance colours; screen-reader pass of reading
mode; the citation check's precision across many articles.

## Next briefs (paste as-is)

1. "Switch on BiasLens AI illustrations: on the Hetzner box add to
   `/opt/biaslens/shared/.env` the lines `IMAGE_GEN_API=gemini` (or
   `openrouter-chat`) and `IMAGE_GEN_MODEL=<an image-output model that key can
   use>`; the key itself (`GEMINI_API_KEY` / `OPENROUTER_API_KEY`) already comes
   from `/opt/fleet/env`. Restart the app, open
   /investigations/3iqMy8Z5ro with its edit link, generate one illustration,
   confirm the AI-generated badge, screenshot desktop and mobile."
2. "In bitbaum/orangecat, replace src/services/images/generate.ts with
   `@bitbaum/ai-kit/images` (same behaviour, BYOK unchanged); keep the tests."
3. "In bitbaum/biaslens, keep the desk (edit links, follows, streak) in the signed-in account so it syncs across devices; additive migration only."
4. "In bitbaum/biaslens, record who reviewed a link and when, show it on the
   evidence card, and add a filter by review state."
