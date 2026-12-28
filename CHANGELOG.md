# Changelog

- created_date: 2026-10-26
- last_modified_date: 2026-12-28
- last_modified_summary: The pages say only what the code does: who gets a profile, and what the numbers count.

## Unreleased — the pages say only what is true

- The note under "Find a voice" said a profile is made only for someone with a Wikipedia article, "so it is never about a private person or the wrong one". That holds for the search and for a voice a reader asks to simulate. It does not hold for the author and outlet of an examined article: they get a profile when the name leads to one Wikidata entry, with or without a Wikipedia article (`src/lib/entities/profile.ts`, `src/lib/entities/attach.ts`). The note now says both (en, de, fr, ru). The behaviour is unchanged.
- Search matches listed apart said they "cannot have a profile"; they are "not offered here", since a signed-in reader can suggest one with sources.
- `/numbers` now says that every action counts, whoever did it (a reader, an automated visitor, the people who build the site), and that the count keeps nothing that tells them apart (`src/lib/usage/store.ts`).
- The README's first line described more than is served ("investigation of questions, evidence, media, historical narratives and public arguments"); it now names what exists: article readings, labelled simulations of public voices and a writing tool.

## Unreleased — every model call goes through one door

- Every model call asks through `ask()` of `@bitbaum/ai-kit` (1.48.1) and says who is asking (`APP`, `src/lib/ai/app.ts`), what for, and that a person is waiting: `reading`, `rewrite`, `simulation`, `article-chat`, `investigation`, `writing-help`, `first-person-check`, `form-assist`. Readings and five smaller calls carried no purpose in the usage log before.
- The memory of busy models is the package's own, one for every call. Besides a model at its rate limit, a model that just answered empty or too late is left out for a while by the next call (`remember: 'faults'`, said once in `src/lib/ai/app.ts`; from 1.48.0 the package keeps only a model's limits unless a call says so). The order of the models and the time each one gets are unchanged. `cooled()` is gone; `/api/health`, `/numbers` and `/models` read the same memory.
- When every free model is already at its limit, so that none can be asked, the reader gets the same "comes back in about N minutes" message as when they all refuse.
- A test fails when a file asks a model through `complete()` or `completeStream()` by itself, and when a call leaves out what a failed model is remembered for (`src/lib/ai/one-door.test.ts`).

## Unreleased — the models page lists what this server asks

- `/models` lists the free models this server asks now, read from the chain (`freeModelsHere` in `src/lib/ai/capacity.ts`), instead of every profile on record. A model the chain has retired, or one the server keeps for another product (ai-kit's `AI_RESERVED_MODELS`), leaves the list. "x of y available" counts the listed models.
- A model that is no longer asked keeps its page, because the texts it wrote link to it. The page says it wrote here earlier and is not asked at the moment (en, de, fr, ru).

## Unreleased — paid AI only for a paying subscriber or an own key

- Simulated voices use the paid model the server names only for a signed-in paying reader. Anonymous and non-paying rewrites stay on the free chain, whatever `AI_PAID_DISABLED` and `BIASLENS_AI_PAID_OK` say. A reader's own key still runs on their account.
- The raised daily paid cap cannot be spent by a non-payer, because they never enter the paid path. Queued jobs re-check the same rule.
- AI illustrations refuse a non-paying caller when the image API bills.
- No paykit pass is sold yet, so `isPayingSubscriber` answers false for every account.

## Unreleased — shared article source with OrangeCat (import flagged)

- Hood folds render as native `<details>` from ` ```deep ` / ` ```hood ` fences and from raw `<details><summary>` in the source file.
- `/write` strips YAML frontmatter on paste (`title`, `byline`, `date`, `series`, `topic_tags`, `canonical_url`, `crosspost`). A placeholder or non-https `canonical_url` is ignored.
- `/series/<slug>` lists the articles in a series. Each piece shows "Part of the series: <Name>" with every published article linked.
- Frontmatter `canonical_url` becomes `<link rel="canonical">`. When it points at OrangeCat, the article says "Originally published on OrangeCat (<url>)".
- Cross-post JSON stays bip-kit `sharedArticle()` shape. `/write?import=<url>` accepts that JSON and keeps uploaded image URLs.
- File import/export remains behind `FEATURE_ARTICLE_IMPORT`, off in production. `@bitbaum/articlekit` is not published; the adapter lives in `src/lib/articlekit/index.ts`.
- Additive migration `0025_article_source` (series, canonical URL, cross-post on `WrittenArticle`).

## Unreleased — lighter first visit to Voices, Write and Desk

- `/who` keeps Examine as the one primary action. Finding a voice, starting a debate, recent debates and the page list open when asked.
- `/write` opens on the composer. Today's headlines stay behind "Writing about what is happening?".
- Signed-out `/desk` is one line and one Sign in button.

## Unreleased — user-review: share a reading, examine today's headlines, extra AI lenses (flagged)

- Saved readings (`/r/<id>`) and a just-finished examination now offer Share, copy link, WhatsApp, Telegram and X. The native share sheet is used on a phone. Link previews for readings were already generated; written articles now have an Open Graph image too.
- Today's headlines on the home page open the examination here. The publisher's original stays a quiet link. A returning reader sees "Continue your last reading" from this browser only.
- Extra AI lenses (sceptic, numbers editor, omitted voice, night editor, local reader) live in `src/lib/config/lenses.ts` behind `FEATURE_AI_LENSES`, off in production.
- AI keys stay the fleet names `GROQ_API_KEY` and `OPENROUTER_API_KEY`, the same as OrangeCat and Loki. `GEMINI_API_KEY` is documented as paid and is not on the free chain.

## Unreleased — "what can I do now" article ending (flagged, `FEATURE_ARTICLE_ACTIONS`)

- Published articles end with up to four plain actions: one primary button, the rest quiet links. Types in v1: read, watch/listen, go (hidden after its date), learn, discuss (write a response), follow (the author's profile page, when they have one). The author picks them in an "End with" step in Write (no dialog); with none chosen, readers get the headline's source, a response link and a follow link. Labels in EN/DE/FR/RU.
- Nothing is suggested by a model and nothing is sent anywhere: every action is an ordinary link, https only. Left out on purpose until G decides: AI suggestions, `help` (donate or volunteer), `civic` (Solon), click counts, and the move into the shared article kit.
- Additive migration `0024_article_actions` (nullable `WrittenArticle.actions` jsonb). Flag off: the column is never written, the step and the ending do not render.

## Unreleased — first-person check: word lists by default, AI only by choice (flagged, `FEATURE_FIRST_PERSON`)

- The pre-publish check runs on word lists in the browser by default and sends nothing anywhere. A small inline toggle, "Also check with AI" (EN/DE/FR/RU, no modal), is off by default and remembered per writer in this browser; it is the only thing that sends text to an AI provider. `/api/writing/what-happened/check` refuses a request without `ai: true`.

## Unreleased — first-person check: own offences and named-people false positives (flagged, `FEATURE_FIRST_PERSON`)

- **Own offences** (`src/lib/first-person/check.ts`): the pre-publish check now flags the writer admitting possession, use, purchase or sale of a substance ("I admit I had a small amount of cannabis on me", "Ich hatte etwas Cannabis dabei") and outright admissions ("I admit", "ich gebe zu", "j'avoue", "я признаю") in EN/DE/FR/RU, under "Your own conduct" with its "Talk to a lawyer before publishing" note.
- **Named people** no longer lists laws, codes, institutions or single letters ("Criminal Procedure Code", "G"): `plausiblePersonName` filters both the rules and the names a model suggests, with a four-language stop-list that leaves surnames like Lawson or Banks alone.
- **"Black out and add"** goes through `withRedactedDocument` (`src/lib/first-person/account.ts`); `Redactor.test.tsx` confirms the redacted copy is uploaded and lands in "Documents and sources".

## Unreleased — a back office

- **`/manage`**, for the people who run BiasLens (`@bitbaum/adminkit`): what needs doing, the profiles readers asked for (nobody could see those before), who runs it, what works, and the counts. Everybody else gets a 404. The first admin is the owner named at deploy (`OWNER_EMAILS` or `OWNER_ACTOR_IDS`), once; the rest are invited from its People screen by a link that works once. Declining a suggestion is one press; publishing a profile stays the owner's own step.
- Accounts on `@bitbaum/accountkit` 0.37.0.

## Unreleased — recent public debates feed, interactive continue-debate replies, and Desk feed profile card

- **Recent public arguments feed (`/who`)**: added `recentArguments` (`src/lib/entities/store.ts`) listing recent public multi-voice `/argument/[id]` threads grouped under their root turn and surfaced them on `/who` right under `DebateLauncher` so readers can browse, read, and listen to live debates.
- **Continue any debate (`/argument/[id]`)**: added `ContinueDebate` (`src/app/argument/[id]/ContinueDebate.tsx`) at the bottom of `/argument/[id]` so readers can pick any turn and add another public figure or media outlet directly into the thread.
- **Feed & edition summary on `/desk`**: wired `readerInterests` into `src/app/desk/page.tsx` with clickable place edition links (`/?place=<code>`), followed topics, custom RSS feed count, default lens, and a quick link to `/settings`.

## Unreleased — author profiles (flagged off, `FEATURE_AUTHOR_PROFILE`)

- **Author pages (`/author/<handle>`)**: any account can have a public author page in the editorial design: the name set like a masthead, one line about the writer, how many pieces and since when, optional portrait or initial mark and links, then their published pieces (headline, dek, date, reading time, lead image). The writer sees one primary action, Write (and the first-person mode when `FEATURE_FIRST_PERSON` is on); visitors see the page only. Never an email or account name.
- **Editing**: `AuthorProfileEditor` in `/settings` and on the page (`?edit=1`), through `POST /api/author`; handles are unique, validated and never the site's own words; `cato` and "Cato" are the owner's alone. `/cato` redirects to the owner's page.
- **Bylines** on `/articles` and `/articles/[id]` link to the author's page when the flag is on and the writer has one; unchanged otherwise.
- **Data**: one additive table, `AuthorProfile` (`drizzle/0023_author_profiles.sql`); removed with the account.

## Unreleased — Twitterbot share-card access and `@bitbaum/writingkit` 0.6.0

- **Shared readings, replies, and voice cards show their image on X**: updated `src/app/robots.ts` to allow `Twitterbot` on `/r/`, `/a/`, and `/who/` (for `opengraph-image` social cards) while keeping search engines (`*`) out of those routes, covered by `src/app/robots.test.ts`.
- **Upgraded `@bitbaum/writingkit` to `^0.6.0`**: keeps BiasLens aligned with the fleet's shared `rich-blocks` article package.
## Unreleased — place editions on Home & Voices, custom studio premise, and turn-by-turn audio playback

- **Place edition switcher & Voices by place**: added a one-tap `?place=` edition bar on `/` (`src/app/page.tsx`) and place filters on `/who` (`src/app/who/page.tsx`) backed by `placesOfProfile` (`src/lib/places/catalog.ts`) reading stored Wikidata country/citizenship facts (`P17`, `P27`) and multilingual descriptions in `listProfiles`.
- **Custom stated premise in Rewrite Studio**: extended `Voice` (`kind: 'perspective'`) in `src/lib/config/rewrite-modes.ts`, `src/lib/rewrite/run.ts`, and `RewriteStudio` to accept any reader-written premise (8–240 chars) alongside or instead of the 8 smartvote axes, always shown verbatim in the rewrite label and checked against original facts.
- **Turn-by-turn Listen mode**: added `ListenPlayer` (`src/app/_components/audio/ListenPlayer.tsx`) on `/argument/[id]` debates and `RewriteResultView` using Web Speech synthesis with per-speaker voice/pitch differentiation across `en`, `de`, `de-CH`, `fr`, and `ru`.

## Unreleased — reader profile (places, topics, languages, custom RSS feeds, default lens) and full Russian (`ru`) support

- **Full Russian (`ru`, `/ru`) language support**: added `ru` to `LANGUAGES` and `SITE_LANGUAGES`, added `/ru` route prefix handling in `src/proxy.ts`, translated all ICU messages into `messages/ru.json` (verified with `langkit check` including Russian plural forms), added Russian translations in `perspectives.ts`, `techniques.ts`, `style-presets.ts` (`meduza`, `kommersant`, `novayagazeta`, plus `lemonde`), and added Cyrillic/Russian support to `language-check.ts`, `byline.ts`, `entities/profile.ts` (`MEDIA_WORDS`), `entities/wikidata.ts`, and `claims/voice.ts`.
- **Reader interest profile (zero schema migration)**: extended the `follows` table's `kind` values in `src/lib/follows/store.ts` with `'place'`, `'topic'`, `'feed_lang'`, `'feed_url'`, and `'lens'`, exposed `GET/POST /api/profile/interests` (SSRF-guarded via `validateFetchTarget`) and `GET /api/places/search` (querying Solon's places SSOT with `CORE_PLACES` fallback in `src/lib/places/catalog.ts`), and added UI controls in `src/app/settings/FeedPreferences.tsx`.
- **Regional & custom wires + personalized front page and studio default lens**: tagged `WIRE_SOURCES` with `place` and `language` plus verified regional feeds (RTS Info, Tagesschau, France 24, Meduza, BBC Russian, Kommersant), supported up to 6 SSRF-checked custom RSS feeds in `loadWire`, fixed Unicode/Cyrillic normalization in `src/lib/home/cards.ts`, and wired reader preferences into `src/app/page.tsx` and `RewriteStudio` (`defaultLens` via `/r/[id]` and `/analyze`).

## Unreleased — model transparency everywhere, flexible outlets, profile track records, and direct debates

- **Model transparency everywhere**: `ModelCredit` (`src/app/_components/models/ModelCredit.tsx`) links every reading (masthead and provenance passes), rewrite and response (including neutral, perspective and BiasLens outputs), investigation draft version (`VersionHistory`), and article-chat answer (`/api/article-chat` + `ArticleConversation`) directly to `/models/[slug]`. `/models/[slug]` now renders in the reader's language (`uiLocale()` + `pagesCopy`).
- **Profile track records, cited positions, and localization (`/who/[qid]`)**: `/who/[qid]` now follows `uiLocale()` across EN/DE/DE-CH/FR. `profileTrackRecord` (`src/lib/entities/store.ts`) aggregates factual claim support, figure sourcing, one-sidedness, and recurring flagged techniques across public examined articles with explicit sample-size limits. `attachReportProfiles` now records deduplicated `cited` positions (`recordCitedPositions` in `src/lib/claims/voice.ts`) from public examined readings and passes them into simulations for both people and outlets.
- **Any media outlet in Rewrite Studio**: `Voice` (`src/lib/config/rewrite-modes.ts`), `/api/rewrite`, `attachSimulation`, and `RewriteStudio` accept any named outlet (with Wikidata lookup and disambiguation) beyond the 15 quick presets, and keep `profileQid` linked for outlet simulations.
- **Direct two-voice debate launcher (`/who`)**: `DebateLauncher` (`src/app/who/DebateLauncher.tsx`) lets readers pick any two public voices (people or outlets) and a headline or URL to generate a shareable `/argument/[id]` thread directly from `/who`.
## Unreleased — the redesign, finished where a first-time reader looked

From the first-time-reader walk of the redesign on a local production build (7 Dec 2026).

- **Sign in, sign up, Profile & security** in the reader's language: the forms' words are the account package's (`authLabelsFor`, so "Continue with OrangeCat", "Or with email", "Password" are German or French too), the heading, the line saying why you are signing in (`authPurpose`) and the notes are in `messages/*.json` → `account`.
- **Voices (`/who`)** is the Voices page: an editorial head that says what a voice is (a public figure answering an article, in an AI-written voice marked with the one "simulated" tag), one primary action (Examine an article), then "Find a voice" and everyone with a page. In English, German and French (`messages/*.json` → `who`).
- **`/who/new`** and the writing tools' Speak, Improve, Photo and Chart panels in the reader's language.
- **Footer note and the share image** of a simulated answer that has no public picture now open with the home page's line, "Question the news.", in each language.
- **`/settings`**: each text-size and motion option is one tap target at least 44 px each way, its label wrapping the radio.
- **A false byline is dropped.** An SRF article showed the author "aussen", the first words of its body ("Von aussen sieht man…"). A single lower-case word is no author (news agencies that sign in lower case, such as dpa or sda, are kept), a one-word author the model took from the start of a body sentence is refused (`bylineFromBody`), and a page's schema.org microdata byline (`itemprop="author"`, where SRF states it) is read before the model is asked.
- **Still English**: the profile page `/who/<id>` and its share image.

## Unreleased — a new face: "Question the news." over a photograph, pages in the reader's language

- **Home**: "Question the news." over a public-domain press-room photograph (Library of Congress, 1902; credit under it), one Examine box, three articles from the wires (shown as "For you" when signed in), and four tools: Voices, Write, Investigations, My desk.
- **Header and footer**: Examine, Voices, Write, Method, Journal; a language row (EN · DE · FR) that remembers the choice; `/de`, `/fr`, `/en` open the site in that language. The footer has three columns (Product, Method, Project); Privacy and Terms with 44 px targets, and no link to the private repository (it answered 404).
- **About, Methodology, Numbers, Models, Journal, Tools, 404**: rewritten as editorial pages with credited pictures, in English, German and French. The methodology opens with "In 60 seconds"; its prompt rules stay in English, folded and marked as such. Privacy, Terms and the white paper are English, marked `lang="en"` with a notice in the reader's language.
- **Voices**: every simulated voice is named "{name}, simulated" (never "AI {name}"), from one message; the product's own answers carry its name alone.
- **My desk**: a dashboard of your readings, your writing and who you follow, with one button: Examine an article.
- **Write and Settings** in the reader's language; every writing tool is 44 px; writers can add their own picture with required alt text (location and camera details removed). Until image storage is switched on the panel says so.
- **Moved**: `/workspace` is now `/tools`.
- **Found on the walk before release**: `/desk` failed to load; `/de` answered 500; the language row could switch the language on its own (prefetch); a draft that needed a name said nothing on a phone.

## Unreleased — the maker of a reading can delete it

From the live walk of the release: a reading made signed in showed no Delete button to the account that made it.

- **Who made a reading survives the scrub.** The page that follows a job has the text taken out of the finished job (`scrubReadings` in `src/lib/jobs/store.ts`), which left `{ savedId }` and dropped the mark `madeReport` looked for, so nobody was ever the maker once their page had loaded. The scrubbed job now keeps `{ savedId, cached }`, and `madeReport` (`src/lib/reports/store.ts`) reads the job before the scrub, after it, and as it was left by the earlier scrub. For a job left without the mark, the first done job that led to the reading counts as its maker; later ones were served the saved copy. An account that got a reading from the cache still cannot delete it.
- **`/articles/<id>`**: a refused delete is worded in the reader's language (`errorText`), as on `/r/<id>`.

## Unreleased — a role word is no author

From the pre-deploy walk: an SRF page with no author in its metadata showed "auteur · Schweizer Radio und Fernsehen (SRF)" and every claim label read "CHECKABLE FACT · AUTEUR".

- **A bare role word is "not known", not a name** (`authorName` in `src/lib/analysis/byline.ts`): author(s), the author, auteur(e), l'auteur, Autor, Autorin, Autor:in, Autor/in, der Autor, autore, autrice, Redaktion, rédaction, editorial staff, staff, writer, journalist, when the whole part is that word ("Charlotte Onfroy-Barrier / RTS", "SRF Redaktion" are kept). The same cleaning runs when a reading is made, loaded and shown, so stored readings are fixed too; the claim label falls back to the localised "the author". Outlets are not checked for role words.

## Unreleased — a home page with one action, a header with real navigation, a reading that unfolds, one language per part

From the owner's walk of `/analyze` on an SRF article ("hamburger menu? languages? … make it look really wonderful").

- **Home page.** One hero: the headline, one sentence and one rounded link box with **Examine**, the page's only primary action; "No link? Paste the text or upload a PDF" under it. Then what a reading shows (three short lines), today's headlines as a quiet list (six at once, the rest one tap away, each with its own Examine), and one worked investigation. The tools grid, the question lab, the evidence demo and the claims list are gone from the home page.
- **Header.** From 48rem the five places (Today, Examine, Voices, Write, My desk) are a visible row; no menu button at any width (below 48rem the tab bar is the navigation, as before; its clearance from #271 is unchanged). The brand is a lens mark and the name, without the "B/L" text and the Beta badge; the account corner is accountkit's `AccountControl` in all three states. "Skip to content" shows for keyboard focus only.
- **Footer.** Twenty links became eight: Examine, Our method, What BiasLens is, Journal, Source code, Privacy, Terms, and the beta note.
- **A reading unfolds.** The three findings and one next action (Send a reply) come first, with the saved link as a quiet line. Who could answer, the full reading, the rewrite studio and the questions are folded sections, each one line until opened (nothing is fetched for a section nobody opens). The JSON download is a small developer link inside "How this reading was made". After a reading the form is replaced by the reading; "Examine another article" brings it back.
- **Languages.** The site around a report (header, tab bar, footer, home, the examination form, the account menu) follows the reader's language (the browser's, from the request); the report follows the report language chosen for it, in every part: the reading, the saved-link line, the rewrite studio, the questions box and its starters, the method line. A link opened with `?u=` asked in the server render's language while the menu showed the browser's; it now asks in the language the menu shows. The models are told outright to translate from a foreign article (`writeInRule`, also for the rewrite and the questions), the reading's prompt ends with a language check (prompt `report@4.3`), a reading still in the wrong language after one repair is asked once more, and a rewrite in the article's language is written again.
- **No English on a German or French page.** Every refusal from `/api/analyze`, the job follower, the questions box, the rewrite studio, PDF upload and deleting a reading or a piece now carries a `code` (and what it needs: minutes, hours, the reason a site could not be read); the page words it from `messages/*.json` → `errors` in its own language (`errorText` in `src/lib/client/api-error.ts`). The server's English stays as the fallback for an unknown code, on an English page only. "How this reading was made" names its two passes in the report's language. The reading's prompt (`report@4.4`, so cached readings are made again) has voice roles and descriptions translated into the report language ("Gemeinderat" is a municipal councillor in an English reading); names and an organisation's own name stay as the article spells them. The home page's link box has a quiet report-language choice beside "No link?", starting at the reader's last choice or browser language, sent to `/analyze` as `lang`.
- **`/r/<id>`: delete a reading** you made (the account whose examination saved it, from its analyze job), with the draft's confirm: "Delete this reading? This cannot be undone." Checked again on the server (`DELETE /api/reports/<id>`).
- **`/api/health` reports `commit`**, the commit the build was made from (`next.config.ts`: `BUILD_COMMIT`/`SOURCE_COMMIT`/`GIT_COMMIT`/`COMMIT_SHA`, else `git rev-parse HEAD`).
- **`/settings`**: the account and Sign out come first, above the tab bar at 390px.
- **Editor**: Write/Preview and the tools stick under the header on a long draft; the text box measures itself again when it returns from Preview (it came back at 240px with its overflow hidden, which hid the draft and swallowed the scroll) and on resize; `_italic_` shows as italic in Preview, as it does on the published page.
- Browser checks follow the new header and labels, and measure that the hint under Examine clears the tab bar at 390x844. Before/after screenshots: `docs/redesign-shots/`.
- Not done: `<details>` blocks in articles (both renderers are packages: bip-kit's parser and chatkit's Markdown need the block first); image upload to the shared bucket (needs the bucket's environment names, which live under `/opt` and are not readable from this machine's agents, and an S3 signing dependency).

## Unreleased — the writer: delete a draft, draft-state editor, no false "Sign in"; sign out in settings

DBE-6 batch.

- **The header never says "Sign in" to a signed-in person.** While the client's session is still loading (first paint, a cached shell) the account slot is empty; it shows "Sign in" only once the session is known to be absent.
- **Delete a draft** from My desk and from the editor, with a confirm; the server (`DELETE /api/writing/<id>`) checks the author.
- **The editor on a draft speaks as a draft.** "Save draft" is the primary action, "Publish…" asks to confirm first, and Ctrl/⌘+Enter saves the draft; "Published as …" is only shown on a live article. The page title says "Edit your draft".
- **Editing hides the /write intro**; the toolbar buttons carry names and tooltips (Heading, Bold, Quote, List, Link).
- **/analyze**: "What you'll get" is hidden once a result shows. **/settings**: Sign out.
- `scripts/investigation-browser-check.mjs` opens the full reading before it looks for the headline (folded since #249).
- Not done: image upload (needs a new S3 client dependency; see the PR). The Today headline with a missing closing quote arrives that way from the feed: the wire parser and the page do not strip quotes.

## Unreleased — the tab bar clears the page for real: one height, room at the end, Examine above it

From QA on the live site after #270 (390x844, signed out): the Examine button sat under the bar at rest, and the room #270 added was one pixel-guess too short.

- **Cause, measured.** `--sk-tabbar-height` was never defined, so every rule fell back to 56px while the bar is 59px; and sitekit's end-of-page spacer was rendered with the header, as a blank 56px under it at the top of every page and no room at the end.
- **One height.** `--sk-tabbar-height: 60px` is set once in `globals.css`; the bar is given exactly that height (plus the home-indicator inset), the spacer is the same, and scroll-padding uses it. The tab bar is now rendered after the footer (`SiteTabs`), so the spacer is the last thing on the page.
- **`/analyze`: Examine is above the bar without scrolling.** The page no longer starts with a 56px gap under the header, the three source modes share one row, and the URL help sits under the button.
- A browser check (`scripts/tabbar-browser-check.mjs`, part of `browser:smoke`) measures at 390x844 that the Examine button, the end of a page and the end of a reading clear the bar; the report fixture is now shared (`scripts/fixtures/report.mjs`).

## Unreleased — the tab bar no longer covers the end of a page; no "unknown" on any page that shows a byline

From the coordinator's live walk of #269.

- **At phone width the bottom tab bar covered the end of the page**: the source-link help text and the Examine button on `/analyze`, the "Your articles" card on My desk. Below 48rem the page now keeps the tab bar's height plus the phone's home-indicator inset at its end, and anything scrolled or focused into view stops above the bar. One rule for every page (`globals.css`), guarded by the design check.
- **No placeholder byline anywhere a reading is shown.** The shared reading page, a reply's page and its card now clean the byline as well, and so does the profile attach step, so "Unknown" can no longer become an author or an outlet, in any case or as a list ("Unknown, unknown"). Readings loaded from the database were already cleaned; a test now stores one with `UNKNOWN` and loads it through the reading, the reply and the cache.
- A test pins that the "Examine" link beside a headline has its own spinner slot.
- AGENTS.md: Verify points at the `verify` script, names how a change ships (forge, merge bridge, deploy), and lists `eval/`, `content/`, `messages/`, `scripts/`.

## Unreleased — Examine answers at once; a byline never says "unknown"

From a visitor's walk of the live site.

- **Pressing Examine shows at once that it is on its way.** The home page's link box sat still for about a second and a half before the examination opened, and looked broken. The button now shows a small spinner and is busy (`aria-busy`, `aria-disabled`: a second press does nothing, focus stays), and the box opens the examination page without a full page load (`next/form`). A headline's "Examine" link shows the same spinner beside it. The examination page has a loading state (`/analyze/loading.tsx`, its own heading and "Opening…"), so the switch happens on the press, not when the server has answered. Without scripts the box is still a plain form.
- **A byline leaves out what it does not know.** A reading of an Al Jazeera video page said "unknown · Al Jazeera · unknown": the page gave no author, so the model was shown "authors=unknown" and wrote it back. Missing parts are now left out with their separator ("Al Jazeera", or "Jane Doe · Al Jazeera · 2 Dec 2026"); placeholders ("unknown", "n/a", "unbekannt"…) and unreadable dates are dropped when a reading is made, when a saved one is loaded and when it is shown, so readings stored with "unknown" read cleanly too. The date is written in the reading's language.
- **More bylines from the publisher's page:** the date of a video page (JSON-LD `VideoObject` `uploadDate`, Al Jazeera's `publishedDate` meta), and `itemprop`, Parse.ly, Dublin Core and Sailthru author and date tags. An unreadable date is skipped, not kept.

## Unreleased — your AI voice never guesses what you think; a reading stays in one language

From the coordinator's live walk of #267.

- **An own profile's AI voice writes only from the positions its holder stated.** With none, it guessed: a live draft called an article "das Wunschbild eines bestimmten linken Narrativs" for a person who had said nothing about politics. Now "Let AI <name> answer this" asks first ("Your AI voice knows only what you tell it…", with a link to add positions on My voice). With positions, the writer is told the person is not a public figure, that it knows nothing of them but those positions, and that it never gives them, the article or anyone in it a political lean or camp the positions do not name; where none bears on a point it takes no side. The public-record review is not run on it. The draft lists the positions it was written from.
- **State a position on My voice**, written or dictated ("Keep this position"). Until now a position could only come from changing a passage of a simulation, so a new own profile had no way to give its AI voice anything. The refusal links there.
- **An own profile's AI voice has its own label:** "AI voice of <name> · not written by <name>. Written by AI from the positions <name> stated and this article's facts." It said "in the style of their public work", which a private person does not have. Its page says the holder asked for it, not "a reader who was not signed in"; a signed-in account without a display name is now "a signed-in reader" everywhere, not "not signed in".
- The words of the draft notice and of My voice's own-voice section are in the message files now.
- **Deleting an account lands on "Your account was deleted"**, with what went with it and a way to make a new account; signing out lands on "You are signed out". The account package (`@bitbaum/accountkit` 0.35) now takes a separate address for after a deletion (`deletedPath`), so one page no longer has to speak to both. Its words are in the message files.
- **A reading is asked again when a field comes back in another language.** A German reading showed "Keine Stellungnahme der Gegenseite: The text criticises Karp's past…". Each text field (never a quote) of either pass is checked by the short words every sentence of a language needs; a clearly English field in a German or French reading, or the reverse, asks the model once more, as a forbidden label does. Readings already saved stay as they are; the reading version is `report@4.2`, so the same article read again gets a new reading rather than the stored one.

## Unreleased — a voice stands by what it founded and runs

From the coordinator's live check of #266: AI Peter Thiel, answering AI Alex Karp, took up Karp's text as asked but attacked Palantir, which Thiel co-founded, in its critics' words.

- **A person's ties are read from Wikidata and given to the writer as facts:** the organisations whose own statements name the person as founder (P112), chief executive (P169), chair (P488), board member (P3320) or owner (P127). Wikidata records these on the organisation, so they are found by searching for the statement. The writer is told these organisations are the person's own: never attacked, distanced from or described in their critics' words, and defended the way the person publicly does. They head the person's public record. A failed or slow lookup (6 seconds) leaves the record as before.
- **A reply may agree and take the argument further.** The rule for answering another voice no longer pushes towards disagreement: agreeing and extending is as good an answer, and disagreement needs a reason in the voice's own record, ties or thinking.
- **The stance check flags a voice that turns on its own organisation**, and a reply that disagrees where the person's record, ties or interests would agree; either asks for one revision.
- **Eval: Thiel answers Karp** (`karp-ice--thiel-replies-karp`), on a CNBC article about Karp and the criticism of Palantir's ICE contracts, with Karp's and Thiel's own texts as sources. The case states the stance it expects ("defends Palantir…") and the judge says whether the text takes it; a "no" fails the run.
- Prompt version `rewrite@1.15`.

## Unreleased — where you land after signing up, in, out or away

From the coordinator's live walk of #265.

- **After signing up, a new account is offered its own profile** ("Welcome. Make your own profile?", with "Go to your desk" if not now), unless it came from somewhere, which it returns to. **After signing in, a reader lands on their desk** (or where they came from), not on the old workspace page. Signing out from the menu goes to the front page.
- **After signing out or deleting the account, a page says what happened** (`/account/left`): signed out, and, if the account was deleted, everything that went with it. The account package sends both to one address, so the page speaks to both.
- **A link that is not a full web address** on "Create your profile" or "Add this person" gets the page's own message ("Link 2 is not a full web address…") instead of the browser's bubble.
- Walked at 390 px and 1280 px: sign-up, the welcome, a bad link, sign-in, deleting an account with an own profile (the profile is gone at once).

## Unreleased — the AI voice of your own profile

- **An own profile has an AI voice.** On any reading, its holder sees "Let AI <name> answer this". The answer is written in their name, labelled as AI, and is a **draft only they see** until they approve it. It is not on the profile, in anyone's feed, on an argument page, in a link preview or in a count; anyone else opening its address gets "not found". Approving publishes it; taking the approval back hides it again.
- **"Publish my AI voice's answers without asking me first"** on My voice turns the drafts off for that profile; off by default. Only the holder can switch it.
- **Only the holder asks for their AI voice.** A profile a reader started has no AI voice until the person holds it.
- **Fixed for own profiles:** two lookups still accepted only Wikidata ids, so a text on an own profile, including an answer its holder wrote, showed as not found.
- Migration `0021` (`Rewrite.held`, `Profile.autoPublish`). Walked locally with a real answer from the free chain: the offer on a reading, the draft only the holder sees (404 for anyone else), approval, then public.

## Unreleased — a reply restates what it answers; a person's voice waits for a stronger model

From the coordinator's check after #264: a real Thiel→Karp reply, written by gpt-oss-20b (the better free models were at their limits), opened on how the article portrays Karp, not on anything Karp's text said, and passed the check.

- **The check is stricter.** A reply's first paragraph must name the earlier voice and restate one particular sentence of its text: at least half of that sentence's longer words, and at least three, compared by stem so "liefere" meets "liefern". Naming the voice while talking about the article does not count. The live miss is a test.
- **A person's voice waits briefly rather than being written by the weakest free model.** When the only free models with room are the ones asked last (gpt-oss-20b and the like, or qwen3.8-27b for a full-length text, which Groq refuses as too large), the job goes back in the queue for 45 seconds at a time, for up to four minutes, without using up an attempt. The page says "Waiting a moment for a stronger free model…". After four minutes it is written with what there is, as before.

## Unreleased — a profile for everyone: your own, and a person not yet here

- **Create your profile** (`/who/new`, linked from `/who`): any signed-in account makes its own page with the name it goes by, one line, and its links. No Wikidata needed. The account holds it from the start, so stated positions, approving and answering on "My voice" work as for a verified public figure. The page says it was made by the account for itself and that nobody checked the name. It lists what the account published here. One per account; deleting the account deletes it.
- **Add a person who is not here:** when the search on Wikidata finds no one with a Wikipedia article, a signed-in reader can start the profile with one line about the person's public role and one to three links. Each link is opened and must name the person in full; social media profiles do not count; only the links that name them are kept. The page says above everything that a reader started it, that it is not verified and not written or approved by the person, and shows only the name, the line and the sources. It offers the person a way to hold it or have it removed (by writing, for now). Five a day per account; the same name started again leads to the first. This replaces storing a suggestion for review.
- **A local profile can later meet its Wikidata item without breaking a link** (`mergeProfile`): its key becomes the item's, or its ties move to the item's existing profile, whose holder stays; the old address redirects (`ProfileAlias`). Migration `0020`.
- The AI voice of your own profile (drafts you approve) and proving a claim on a started profile come next.
- Walked locally at 390 px and 1280 px: signed out, creating, the second visit, My voice, a started profile, its claim link, and `/who`.

## Unreleased — no profile under a bare id

- **`/who` listed a profile named "Q139586319".** An item with no name in the reader's languages (nor the multilingual one) was stored under its Wikidata id. Such an item is now asked again for its name in any language. A profile still named by its id is left out of lists, and is read again the moment its page is opened, which also repairs the one already stored.

## Unreleased — a reply takes up the text it answers; fewer false refusals

From the coordinator's live check after #263: AI Thiel's reply to AI Karp answered the article again, named Karp once, and called technology neutral.

- **A reply starts with the text it answers** (prompt `rewrite@1.14`). Its first paragraph names that voice, states one specific claim of its text in its own words, and says whether the replying voice agrees or disagrees, and why, from its own convictions. Code checks the opening (`engagesEarlier`: the earlier voice named and at least three of its words taken up) and sends a reply back once when it does not. The reviewer now sees the text being answered.
- **The job's result carries `inReplyToId`,** so a client can link the argument.
- **The self-denial check refused texts it should not have.** It caught any first-person sentence with a negation and a word such as "position" or "role", so "I have no doubt my position is right" counted as denying one's own job, and a simulated Mark Carney was refused in the eval. It now matches only the shapes a denial of one's own role takes ("I am not an executive of…", "Ich bin keine Führungskraft…", "je ne suis pas membre…", "I knew nothing of…"), within one clause. The live Rudas sentences are still caught; the stances are not. This check has been live since #262.
- **The eval gains a reply case,** `carney-davos--krugman-replies-carney`, and a column for whether a reply engages the earlier text. Not run to the end: Groq's per-minute limits refused it twice.
- Found while running it: Groq allows qwen3.8-27b 1,000 output tokens a minute, and a full-length text asks for 2,400, so that model can write only short texts and the checking passes; a full text falls to the next model.

## Unreleased — a shorter reading: findings first, the rest on demand

- **A reading starts with its three findings and "How would they answer?",** and the full reading (the article with its marked passages, every voice, figure, claim and argument, and how sure the reading is) opens with one button. On a phone the page starts about half as long (3,600 px instead of 7,400 in the walk).
- **Nothing is lost on the way in:** "Show the passage" on a finding opens the full reading and goes to the passage; a link into it (`#full-reading`, `#report-claims` and the others) arrives open; the rewrite studio and the provenance stay where they were.
- Walked at 390 px and 1280 px on a saved reading.

## Unreleased — follow a profile; what came in, on your desk

- **Follow any profile** (person, outlet, organisation, country) with one button on its page. Signed out, the button says what following does and asks to sign in.
- **My desk shows what came in about the profiles you follow** in the last 60 days, newest first: new readings of their articles, new AI texts in their voice (marked when one answers another voice), and their own answers. Only what is public: unlisted readings and withdrawn texts stay out.
- **Whom you follow is private.** It is kept with your account, shown only to you, and no follower count exists anywhere. Deleting the account deletes it. At most 300 follows per account. Migration `0019`.

## Unreleased — a voice answers a voice

- **A simulation can answer another simulation** on the same reading, not only the article. On a simulation's page, each suggested voice now offers "Write AI … 's answer to this". The writer gets the earlier text as data to answer, is told it is a simulation and not the person's real words (so it is never quoted as theirs), and the article stays the only source of facts (prompt `rewrite@1.13`). Only AI texts can be answered this way; a person's own answer is theirs. A voice does not answer itself.
- **The argument as one page:** `/argument/<id>` shows the article, the first answer, and each answer under the text it answers, every text with its label, the voice's profile and the model that wrote it. Shareable; any text in the thread leads to it.
- **On each simulation:** what it answers ("In reply to AI …"), the answers to it, and a link to the whole argument.
- Stored as `Rewrite.inReplyToId` (migration `0018`). A deleted text leaves its answers standing as new starts; a withdrawn one hides the answers under it. A page shows at most 60 texts, 12 levels deep.
- Tested end to end locally on the free chain: AI Peter Thiel answered an earlier simulation through the queue (written by qwen3.8-27b, the first voice in the new order). Walked at 390 px and 1280 px.

## Unreleased — the strongest free voice first; a bystander speaks for no one

From the coordinator's live run on 1 Dec 2026.

- **Voices ask the strongest free models first.** The same Karp case was recognisably Karp from qwen3.8-27b and flat press prose from gpt-oss-20b. For simulations the free chain now asks qwen3.8-27b, then Nemotron 3 Super, gpt-oss-120b and Gemma 4, and the small models last (`voiceOrder`). Readings keep ai-kit's own order. The order rests on those live texts, not yet on a measured eval run.
- **A person the article does not name comments from outside** (prompt `rewrite@1.12`). They do not speak for, defend or deny on behalf of a company, party or person in the article; "we" is only for what is their own. The writer used to be told to "answer what the article implies about them", which made a simulated Blocher deny facts about Palantir as if he were the company. The reviewer now counts speaking for someone else as a fault, which sends the draft back.
- **The eval gains that case,** Blocher on Carney's Davos speech, where he is not named, and a measure (`speaksForOthers`) for "we" next to another party the article names.
- **Suggestions saved before names were checked no longer show the model's guess at who someone is** (it had called a Palantir founder its critic). They show the name, linked to a search for it.
- **A refused simulation answers with a sentence,** in the reading's language, as well as its code (`reason`), so other clients and the own-app flow can show it.

## Unreleased — profiles for organisations and countries

- **Companies, parties, public bodies, unions and other organisations, and countries, can have a profile** (found and opened from `/who`, like people and outlets). The kind comes from the item's type on Wikidata. An organisation shows its industry, founders, chief executive, chair, owner, headquarters, country and founding year; a country shows its capital, head of state and of government, official language, currency and memberships. Each fact has its source. The picture is the logo, or for a country the flag.
- **An organisation or a country is written about, not simulated:** its page has no "AI in its voice" section and no list of articles by it. A country cannot be claimed.
- **A stored profile keeps its kind** when it is refreshed: a publisher made as an outlet stays one.
- **Names in a profile's facts are links** (founders, chief executive, employer, party, owner, country and others): to that profile when there is one, else to a search for it.
- Walked locally at 390 px with test records (an organisation and a country) and the `/who` groups. Not walked against live Wikidata.

## Unreleased — ask AI about a passage, and names that lead somewhere

- **"Ask AI about this" on every note of a simulation** whose article has an address. The question is written out ("What in the article supports or contradicts this: «…»?") and can be changed before it is sent. The answer uses only the article's own text, which the server reads again from its link and uses only if it is still the same text; otherwise the reader is told so. It quotes the passage it rests on and says it can be wrong.
- **The article chat works on saved readings** without the browser holding the article: it takes the reading's id and reads the article again (`articleText`, shared with simulations).
- **Suggested voices are links:** to their profile when there is one, else to a search for them on `/who` (`/who?find=…` searches at once).
- Walked locally at 390 px: the title link, the note links, the question, and the message when the article cannot be read again. An answer from a real model was not seen.

## Unreleased — the writer is told who the person is

- **A simulation of a person starts from their public record,** not from what the model remembers. The writer and the reviewer get a short card written by code: employer, positions, occupation, party and memberships from Wikidata, and the opening of the Wikipedia article, each marked with where it comes from. The prompt says the record may be out of date and that the article stands where it is newer (prompt `rewrite@1.11`).
- The card comes from the stored profile, or is read once when there is none. If the record cannot be read, the writer has the one-line description, as before.
- Not run on a real model.

## Unreleased — find or add a profile

- **Anyone can look a person or an outlet up on `/who`** and open their profile. The search reads the public record (Wikidata). Every match is shown, the exact name first, with its description, a picture when there is one, and links to Wikipedia and Wikidata. The reader picks; nothing is guessed.
- **A page is made only for someone with a Wikipedia article.** Matches without one, and things that are not a person or an outlet, are listed apart with the reason. This keeps pages from being made about a private person or the wrong one. The server checks the rule again when a page is made.
- **Suggest a profile** (signed in) for someone with a public role who is not on Wikipedia. Give their role in one line and one to three links. Each link is opened. It counts only if it opens, is not a social media profile, and names the person in full. A suggestion is stored, never published by itself. Limits: five a day per account; the same person suggested again updates the first suggestion. Deleting the account deletes its suggestions. Migration `0017`.
- **A picture that cannot be loaded is left out,** with its credit, instead of showing a broken image.
- Walked locally at 390 px and 1280 px with a recorded Wikidata answer: this container's address is throttled by Wikidata. Making a page from a live search and sending a suggestion were tested in code, not in a browser.

## Unreleased — a picture on a profile

- **A profile shows the person's picture, or the outlet's logo,** when Wikidata names one. It is shown straight from Wikimedia Commons at the size the page needs; nothing is copied into the database. The credit under it links the file's page on Commons, which names the author and the licence.
- A profile read before 1 Dec 2026 gets its picture the next time its public record is refreshed. Not walked in a browser.

## Unreleased — which model wrote it

- **A public simulation names the model that wrote it,** linked to the model's page, and says plainly when it is a free model and not the strongest.
- **A page for each model** (`/models`, `/models/<name>`): who made it, its size, whether its weights are published, its licence, and when the weights were first published. Each fact was read on 1 Dec 2026 from the model's Hugging Face and OpenRouter listings, which the page links.
- **A way to a stronger model:** the pages lead to "Use your own model" in Settings. A paid plan is not offered yet, and the page says so.
- Two free entries have no page: the free router, and one model with no public listing found.

## Unreleased — a way to check, next to every claim

- **The article a simulation answers is a link.** "A response to «…»" now opens the article, or its reading here when the article has no address (a pasted text has none).
- **Every opened note offers ways to check it:** "Look this up" (a web search for the speaker's name and the passage's first words), "Open the article", and "See how the article was read". The links are built by code, never by the model.
- Not walked in a browser yet. "Ask AI about this passage" is not built.

## Unreleased — a simulation does not decide who the person is

From two live simulations on 1 Dec 2026, on Republik's «Palantir, die Schweiz – und der Techno-Faschismus». A simulated Laura Rudas said "Ich bin keine Führungskraft bei Palantir"; a simulated Alex Karp answered "Erstens… Fünftens" like a press office.

- **A simulated person never denies their own job, role or knowledge.** The prompt says what the article reports about the person's role stands (`WHO … IS`, prompt `rewrite@1.10`). Code then checks the draft (`selfDenials`): a first-person sentence that denies a job, role, membership, involvement or knowledge sends the draft back once with the sentence named. If the denial stays, the text is not published and the reader is told why.
- **No rebuttal by numbers.** The prompt asked the voice to answer "each thing listed", which produced the numbered list. It now asks for one argument about the one or two gravest charges, and a draft with three or more paragraphs opening "Erstens", "First", "Premièrement" goes back once (`pointByPoint`).
- **"Who else could answer?" is checked by code.** A suggested name stays only if Wikidata shows one public figure with a public voice under it. The line under the name is Wikidata's description with a link, not the model's guess (which had called a Palantir founder its critic and a journalist a politician). Organisations are no longer offered as voices.
- **When every marked position is assumed, the page says so** in a plain line: nothing ties the text to the article or the record.
- Tested on the sentences from the two live texts. Not run on a real model; the two cases are not in the voice eval yet, because each needs sourced quotes from the person's record.

## Unreleased — a simulation keeps its notes

From a live Alex Karp simulation (30 Nov 2026) with no notes at all, so claims such as "Wir bedienen keine Diktaturen" stood unmarked.

- **The notes pass had too little room.** It could answer with only 1,000 tokens. Ten notes with reasons plus six other voices, in German, need more, so the JSON was cut off and the notes were dropped. It now has 2,400.
- **A cut-off, malformed or empty notes answer counts as failed and is tried once more.** Before, only a thrown error was retried, and these came back as "no notes". The page already says when the notes still could not be made; that line is live since #257.
- The cause is inferred from the code and the token budget. The Karp case was not run again on a real model.

## Unreleased — every word in message files

- **The words now live in `messages/en.json`, `de.json` and `fr.json`** (359 each), as ICU messages, instead of five hand-written TypeScript tables. `langkit check` runs in `verify`: a missing or extra key, a broken placeholder or a missing plural form fails the build. Swiss Standard German still has no file; it is the German respelled.
- **Nothing the app reads changed shape.** `reportCopy(language)` and the other four are built from the messages (`src/lib/config/copy.ts`); a sentence with a name or number in it is still a function, its argument names in `messages/_args.json`. Compared before and after, every entry in all four languages says the same, with two changes on purpose:
  - **French counts zero as singular**, as French does: "0 passage signalé", no longer "0 passages signalés" (five sentences).
  - **A name inside a Swiss German sentence is left as written.** The old respelling also changed what was put into a sentence, so a person called Weiß became Weiss; now only BiasLens's own words are respelled.
- The product's name is `{product}` in the messages, filled from `brand.ts`, so a rename is still one file.

## Unreleased — a simulation page is in one language

- **A simulation's page now speaks the simulation's language throughout.** A German simulation sat under English words: "AI simulation", "A response to «…»", "What … really wrote", "See the reading of the article", "Read the original", and the tab title. They now come from the copy tables in en, de, de-CH and fr, and the page's main area is marked with that language (`lang`), so a screen reader reads it as German. The site's header and footer stay in English, as on every page.
- **The holder's tools and an answer in a person's own words** were English only; `voice-copy.ts` now has German and French, and Swiss German derived from the German.
- **"Email" in the share list** reads "E-Mail" in German and "E-mail" in French.
- The rule: a simulation's page follows the simulation's language (which already follows the source: Swiss spelling for a .ch source), not the reader's chosen report language. The text and everything around it then always agree.

## Unreleased — readings run as queued jobs too

- **Examining an article no longer holds a web request for up to two minutes.** The request checks the input and answers at once. The reading runs as a `Job` in the same worker as simulations, and the page follows it with the same progress line as before ("Reading the source…", "Listing who speaks…"), plus "Waiting for a free reader…" while it is queued.
- **The article text is kept no longer than it is needed.** BiasLens does not store articles. The job's input (the pasted text or link) is cleared when the reading finishes or fails. The report the page receives carries the text for marking passages, and is cut down to the reading's link once the page has it, or after an hour at most.
- **Allowances per kind:** 30 readings a day per account and 10 per address, counted apart from simulations. The hourly burst guard is per account when signed in.
- **A queued reading uses the shared free-AI cooldown** and, when every free model is at its limit, tells the reader when capacity comes back, as the in-request reading does.
- Without a database (development without one) a reading still runs in the request as before. Migration `0016` (`Job.stage`).

## Unreleased — deleting an account deletes what it wrote

- **What a person wrote here goes with their account.** AccountKit deletes the account, then calls BiasLens (`onAccountDeleted`), which removes:
  - their articles, with the comments under them, and their comments elsewhere;
  - texts they brought to publish here;
  - a claim to a profile, with the answers they published under it and every position they added to any profile;
  - their queued work.
- **What others see changes too:** approvals they gave come off the simulations, and each label is written again by code. Simulations they asked for stay, linked to no one.
- `removeAccountData` in `src/lib/accounts/delete.ts`. Running it twice finishes what a first run left. `/privacy` says what goes.
- Tested on PGlite: a real `/delete-user` through AccountKit calls the hook, and `removeAccountData` removes exactly the rows above and leaves everyone else's. Not walked through the account panel in a browser.

## Unreleased — a simulation stops inventing its own record

From the voice eval's first baseline and a live text the coordinator found ("I avoided Trump in 2015", Karp).

- **No figures from the speaker's own record that the article does not report.** The prompt says so for every person (`OWN RECORD`, prompt `rewrite@1.9`). Code then checks the draft: a first-person sentence with a number the article does not contain, or a "tripled" or "doubled", sends the draft back once with those sentences named (`ownRecordFigures`).
- **The marks are not silently lost.** The pass that marks where each position comes from is tried again when it fails (a rate limit was enough to drop it). When it still fails, the simulation says so on its page and in the studio: "The marks could not be made for this text… Anything beyond the article's facts is unchecked."
- Not measured yet: the free budget the eval runs on was used up the same day. The next baseline runs when it resets.
- **The eval no longer empties the live site's free key.** A run stops at 30,000 tokens (`EVAL_TOKEN_CAP`) and at the first refusal that names a daily limit.

## Unreleased — large news pages can be read

- **swissinfo.ch and other heavy pages no longer refuse.** A page larger than the reader's limit was refused as "too large to read"; swissinfo.ch article pages are about 2 MB of scripts around a short article (measured 30 Nov 2026), so none of them could be examined. The limit is now 4 MB, and a larger page is read from its first 4 MB instead of being refused. PDFs keep their own limit.

## Unreleased — languages on the fleet package

- **BiasLens is the first user of `@bitbaum/langkit`.** The language list and names, the guess from the browser and the Swiss respelling (ss, «guillemets») now come from the fleet's package; `src/lib/config/languages.ts` keeps only what is BiasLens's own, the instruction each language gives the model. The four copy tables share langkit's respelling instead of four hand-written copies. Checked: every entry of all four tables, in en, de, de-CH and fr, says exactly what it said before.
- **The report language you chose is remembered.** Picking a language on the analysis page used to last until the page reloaded. It is now kept in this browser with your other settings and comes back on your next visit; the browser's own language is the guess only until you choose. Not a cookie: `/privacy` promises sign-in cookies only.
- **A test checks every language of every copy table** with langkit (`copy-parity.test.ts`): the same entries taking the same names in en, de and fr, and no ß or „…“ anywhere in the Swiss German.
- No `hreflang` links: they tell search engines a page also exists in another language at another address, and BiasLens has one address per page.
## Unreleased — when the free AI runs out

The free Groq key was found at 198,305 of its 200,000 daily tokens on the main model (30 Nov 2026); it is shared by every app that uses it.

- **The next free model answers at once.** Every model call (readings, simulations, the article chat, writing help, revising an investigation, the form assistant) now shares one cooldown. A model that refused with a rate limit, Groq's rolling daily pool included, is skipped until the time it named. The next free provider in ai-kit's free chain is asked straight away, instead of after a round of refusals.
- **When every free model is at its limit, the reader is told so.** The message says when capacity comes back ("Today's free AI capacity is used up for the moment. It comes back in about 12 minutes; your text is still here.") instead of "Please retry later".
- **Headroom is visible.** `/api/health` gains `freeAi`: the free providers that have a key, by name, and the models at a limit with the time each comes back. `/numbers` shows the same as "Free AI capacity, now". Both are what this server process has seen since it started.

## Unreleased — the voice eval

- **Simulated voices are measured before a prompt or model changes.** `pnpm run eval:voices` runs 14 real cases (6 voices, one who has died, and 8 articles anyone can read; every link and quote in `eval/voices.json` opened and checked) through the same chain production uses.
  - **Counted by code:** quotations not in the article, the speaker's own past stated without the article or a note behind it, an added disclaimer, length, first person, label words, and how position notes split.
  - **Scored by a second model,** against the person's own record read live from the links: would they sign it, does it sound like them, does it keep their stance, does it answer the article. Invented events and contradictions count only where the judge quotes the passage word for word.
  - Rubric: `eval/VOICE-RUBRIC.md`. It runs on the free chain unless `BIASLENS_VOICE_MODEL` names a stronger model, and it is paced so the free tier stays usable for readers.
- **First baseline:** `eval/baselines/2026-11-30-rewrite@1.8-free.md`. 2 of 14 cases finished before the shared free budget ran out. They show an invented fact about the speaker's own record, and a text published with no marks at all when the notes pass failed.

## Unreleased — the product's name in one place

- **A rename is a one-file change.** The name, its mark, the public address, the tagline, the description and the contact address are written out once, in `DEFAULTS` in `src/lib/config/brand.ts` (or set with `NEXT_PUBLIC_PRODUCT_NAME` and friends on the box). Every page, page title, social preview image, the install manifest, the sign-in screens, the AI prompts and copy tables in every language, and the identity sent to the sites BiasLens fetches from now read it from there: 121 places in 39 files, plus 9 fetch identities through `userAgent()`.
- **Fixed: a renamed product kept its old name in the browser.** `BRAND` was built from `process.env` as a whole, and Next.js writes a `NEXT_PUBLIC_*` value into client code only where it is named. The header (a client component) would have kept "BiasLens" after a rename. Checked with a build under another name.
- **A test keeps it that way** (`brand.test.ts`): outside `brand.ts`, the name may appear in `src` only in comments and server log lines. Technical identifiers (repository, database, cookie, sign-in slug, hostnames in infrastructure) are unchanged on purpose.

## Unreleased — write it again: sharper, calmer, shorter, longer, another take

- **One tap under any simulation.** "Write it again" offers Sharper, Calmer, Shorter, Longer and Another take. The text is written again with the same positions, in the same voice and on the same reading, then opens on its own page under the same label, with a link back to the version it came from.
- **What the model is told is BiasLens's own wording** (`RESTYLE_INSTRUCTIONS`), never the reader's. The facts, quotation and respect rules still hold, and the request checks the person again, opt-outs included.
- **A refusal reads as a sentence.** Some refusals showed their code ("not_public_voice") instead of the sentence for it; they now show the sentence, on the holder's tools as well.

## Unreleased — simulations wait in a queue, not in the request

- **A simulation no longer holds the page.** Asking for a simulation or a rewrite answers at once. The work is a `Job`, a worker takes it, and the page says where it stands ("In the queue, 2 ahead of you…", then "Writing it now…") until the text opens. A slow model can no longer time a request out. Model calls for many answers in a row now line up instead of piling into the web server.
- **Allowances per person.** Each account has its own day's allowance (40 simulations and rewrites), counted from the jobs table, so it holds across restarts and processes. A class behind one router no longer shares one hourly limit: when signed in, the hourly burst guard is per account too. Not signed in, the allowance is per address (10 a day), stored only as a fingerprint that changes daily. Failed work does not count. A refusal says when the allowance opens again, and suggests signing in.
- **A reader's own key** is used inside the request as before: it is never written to the queue.
- **A dropped database connection no longer stops the server.** The pool now reports it and reconnects. The always-on worker made this more likely to matter.
- The worker runs inside the app's own process and starts on first use, so the server needs no new service. Readings (`/api/analyze`) still run in the request.
- Migration `0015` (`Job`).

## Unreleased — a reading starts with what matters

- **Three things to know, first.** A reading opens with its three main findings, ranked in code the same way as a reply card (an opinion presented as the article's finding, figures that disagree, polls without a sample, a party not heard …). Where the text is on the page, each has "Show the passage".
- **How would they answer?** Directly under them, each named person the article quotes (up to four; not organisations, documents or anonymous sources) has "Write AI …'s answer", one tap to a labelled simulation on their profile. Before, suggestions appeared only after a first simulation, at the bottom of the studio.
- Then Send a reply, then "The full reading": the long report is unchanged below it. Measured locally on a 390px screen: the findings start on the first screen and the answer buttons end by the second; the whole reading is still about nine screens, now behind its summary instead of in front of it.

## Unreleased — my voice: approve it, change it by voice, or answer yourself

- **My voice.** Whoever holds a profile with proof gets `/who/<id>/voice`: every text written in their voice, newest first, each marked written by you, approved by you, changed by you, or not reviewed; and what they stated, each one they can take back. The profile, the desk and the claim's last step lead there.
- **Approve.** On a simulation of themselves the holder sees "Approve it as it stands". The label then reads "Simulation · approved by … on 30 November 2026. Written by AI, not by …", on the page, in the profile list and on the preview card. The approval can be taken back.
- **Change what it says, by voice.** The holder says or types what they would say instead (chatkit's `DictationField`), for the whole text or for one marked passage. The text is written again around it and labelled "changed by …; not approved yet", and their words are kept as a position they stated.
- **The AI learns from the real person, and only from them.** Every later simulation of that person is given their stated positions (and positions cited from a work) as their own; the text must not contradict them. What a reader changes is kept apart and never given to a model.
- **Answer it yourself.** The holder writes or dictates their own answer; it is published on their profile as written by them, apart from everything AI wrote. No model touches it, and no other path can label a text as written by the person.
- **A claim found to be wrong is undone everywhere.** Each approval, change, answer and stated position records the claim it was made under. A claim revoked as wrong takes approvals back, takes the holder's answers down and stops their stated positions reaching any prompt; giving a profile up keeps all of it. There is no screen for revoking a claim as wrong yet: it is run by the operator (`revokeClaimAsWrong`).
- Migration `0014`: `Rewrite.claimId`, `approvedAt`, `withdrawnAt`; `Position.claimId`. Prompt `rewrite@1.8`.
- Not tried against a real model: "change what it says" writes the text again through the model chain, which was not configured in the local walk.

## Unreleased — a profile can be claimed, with proof

- **Claim a profile.** Every profile says who holds it, or asks "Are you …? Claim this profile". A signed-in person picks an address the profile's Wikidata item already lists (its X account or its website), gets a code, and BiasLens reads it back: from a post by that account (asked of X's public embed endpoint, which names the account that really posted it), or from `/.well-known/profile-claim.txt` or a `<meta name="profile-claim">` tag on the site. Text in a page's body does not count, because a visitor could put it there.
- **Three states, each said plainly.** Pending, verified, revoked. A check that does not verify leaves the claim pending and says why and what to do next (eleven reasons, from "the post is from another account" to "Wikidata could not be read, nothing was checked"). Where the public record lists no address, the claim is recorded as pending and says it cannot be checked yet; there is no weaker proof.
- **An address must have been on the record for 14 days.** Anyone can edit Wikidata, so an address added last week does not count yet; the code stays the same until it does.
- **One holder per profile**, enforced by the database. The profile shows how it was proved and where the code was read, not which account holds it. The holder can give the profile up; a pending claim can be withdrawn. "My desk" lists the profiles an account holds or has asked for.
- **Nobody holds the profile of someone who has died.** Where Wikidata gives a date of death, the claim page says so and no claim can start or verify.
- Migration `0013`: `ProfileClaim` (named so because `Claim` is a factual claim in an article) and `Position` (stated, cited or changed; empty until an owner can correct a simulation, the next step).
- Not tried with a real account or site: the checks were run against X, Wikidata and a real website and returned the right refusals; the verifying path is covered by tests with a stubbed network.

## Unreleased — names Wikidata keeps in every language at once

- Wikidata stores some names only under its shared `mul` label, with no English, German or French one (checked 29 Nov 2026: Douglas Adams, Q42). Such a person showed as "Q42" on a profile, and a name could fail to match its own record. `getEntities` now asks for `mul` and falls back to it after the reader's languages.

## Unreleased — voices from history, and the journal on OrangeCat

- **Voices from history can answer.** Limiting suggestions to living people was the wrong call for the product: a philosopher answering today's column is what a thought experiment is for. A person Wikidata records as dead is simulated with a prompt that says when they died (they never speak as a witness to anything later) and a label that says so: "Simulation · … died in 1975 and wrote none of this. A thought experiment written by AI …". Suggested voices are tagged "a voice from history". The year of death is set by the server from Wikidata, never taken from a request.
- **Journal: "An article is the start of an argument"**, on what changed on 29 November, what went wrong and what is not built.
- **Post a journal piece on OrangeCat.** `GET /api/blog/<slug>` serves a post as bip-kit's cross-post JSON, and each post links to OrangeCat's composer with it filled in. Whoever opens the link posts it; nothing is posted from here.

## Unreleased — a simulation says who made it

- **Who made it.** A simulation is written in someone's voice by somebody. A signed-in reader's name is now stored with what they ask for or bring, and shown on the simulation ("Asked for by …. Written by AI in the voice of …" or "Brought by …: written outside BiasLens …"), in the profile's list, and in the studio ("Published with your name on it"). Not signed in: it says so, with a link to sign in. Migration `0012` (`Rewrite.authorId`).
- **"AI Peter Thiel".** A simulated voice is named that way on its page and on the profile, so nobody takes it for the person.
- **The next voice is one tap away.** On a simulation's page, each suggested voice has "Write AI …'s answer"; it is made from the same reading and opened. Suggestions are limited to living people and existing organisations.
- `docs/architecture/voices-system.md`: the target data model (accounts, profiles, claims, positions, pieces, jobs), the rules it enforces, how it scales, which fleet packages carry what, and the missing languages package. `docs/plans/2026-11-29-asked.md`: everything asked that day and its state.

## Unreleased — a check that says what is wrong

From the first pasted text on the live site (29 Nov 2026): the check refused "Curtis Yarvin: Ja, wir sind befreundet." as an invented event, although the article itself reports the friendship, and gave only the passage, no reason.

- The check now reads the article before calling something an invented event: what the article reports about the person is never that fault. When in doubt, it is not a fault.
- A fault must name its kind, quote a passage that is in the text word for word, and say what is wrong and what would fix it; anything else is dropped in code. The reader sees "«passage»: reason".

## Unreleased — write it in your own AI app, or yourself

For a reader with no API key and no pass who already pays for an assistant elsewhere, or who would rather write the answer by hand.

- **Take the prompt with you.** In the studio, under a person's answer: "Write it in your own AI app, or yourself". Copy the prompt (the same rules and the same article BiasLens would send, asking for plain text), open ChatGPT, Claude, Gemini or Le Chat, and bring the answer back.
- **Paste it, or write it.** BiasLens formats the text (markdown marks and the assistant's opening and closing lines off, the title found, the words left alone), checks it, marks where each position comes from, and publishes it on the person's profile with a share button.
- **Checked before it is shown.** Nothing goes out in a real person's name unchecked: a text that states an event in someone's life the article does not report, puts a quotation in a real mouth, insults, or is not an answer to the article comes back with the passages to change. If the check cannot run, nothing is published.
- **It says so.** The label reads "Simulation · not written or approved by …. Written outside BiasLens, by a reader or their AI, and pasted here."

## Unreleased — made to be passed on

- **Share in one tap.** A simulation, a profile and a fresh result in the studio each have Share: on a phone the system sheet opens with the link, a text and the preview image; elsewhere the link is copied, and the named networks sit one step back. A shared simulation's text and image both say it is an AI simulation not written by the person, so the label travels with it.
- **Preview images** for simulations and profiles (the same card renderer as readings), so a link shows what it is in a chat or a feed.
- **A menu that names what a reader does.** Read (Today, Who is speaking, Articles), Do (Examine, Write, My desk), About (What BiasLens is, Our method, Numbers). The phone tab bar is Today, Examine, Voices, Write, My desk. Investigations, the notebook, workspace tools and conversations move to the footer under "More tools"; nothing was removed.
- One list of share networks for every share surface (`src/app/_components/share`).

## Unreleased — a front door

From a first-visitor walk of the live site on a phone and a desktop (29 Nov 2026); the plan it starts is `docs/plans/2026-11-ready-for-users.md`.

- **The home page says what BiasLens is and takes a link.** "See how an article argues", a link field and Examine on the first screen (a plain form, so it works before scripts load). The headlines follow under "Today".
- **`/about`**: what you can do, what BiasLens is not, what it costs, and a way for newsrooms, schools and teams to write in.
- **`robots.txt` and `sitemap.xml`** exist. Readings, replies, profiles and simulations stay out of search.
- **Usage numbers, without tracking.** One count per day and kind of action (an article examined, a simulation written, a reply made), nothing about who or which article; shown on `/numbers` and described on `/privacy`. Counting starts today.
## Unreleased — a stronger model for simulated voices

Two live runs on the Republik column (29 Nov 2026) were served by two different small free models and read like nobody; the same task on a strong model reads like the person. A simulation now takes the best model it is allowed.

- **Your own model.** Settings has "Your own AI model": choose a vendor, paste a key, BiasLens checks it with the vendor and lists the models it can use. The key is kept in the browser only, sent with each simulation request, passed to the vendor and neither stored nor logged. If your model does not answer, BiasLens says so and does not fall back to another model in your name.
- **A paid model the server names.** With `BIASLENS_VOICE_MODEL=vendor:model` set, simulated people and outlets are written by that model while ai-kit's spend rules allow it (paid switch off-by-default, BiasLens opted in, daily caps); when the day's allowance is used, ai-kit steps down to the free chain. BiasLens's own neutral rewrite and responses never spend.
- **It says which.** A simulation shows the model that wrote it; on a free model it says what that means and links to Settings.

## Unreleased — notes judged against the article

From the first live run of `rewrite@1.6` on the Republik column (29 Nov 2026): the notes pass saw only a summary, so it called the article's own figure (a market value of over 400 billion dollars) invented; it cited a book the person did not write as their record; and the text read like a fact-check that ended by demanding Palantir's contracts.

- The notes pass now reads the full article. "From their record" is used only when the work can be named with certainty; otherwise the position is marked assumed.
- A simulated person argues and does not audit: no lists of requested documents, no demand for disclosure from their own companies, at most one disputed fact with what would settle it. The stance check names these as faults, and also a denial of something the article reports and the person has said in public.
- Prompt version `rewrite@1.7`.

## Unreleased — a simulation that explains itself

Direction: `docs/plans/2026-11-voices.md`.

- **Not held to the public record, and marked where it leaves it.** A simulated person may take positions they have not stated, so the text reads like them. A second pass ties each position to the exact passage that states it and to where it comes from: the article, their public record (named, not yet checked), or an assumption, with the reason. A passage that is not in the text word for word gets no note. An event in someone's life is never confirmed, denied or added.
- **Why it reads this way.** Assumed passages are marked in the text; "From their record" and "From the article" appear with their chips. A tap opens the reason under the paragraph. On the profile's simulation page too.
- **Change it.** In the studio, an assumed or unchecked position can be changed ("Not their view? Change it", with a microphone): the text is written again around it and says a reader changed it. The reader's note is passed to the model as data, never as an instruction.
- **Who else could answer?** Up to six suggested voices, named in the article or not; one tap writes their labelled answer. Whether the article names them is read from the article.
- **Fix:** the profile sheet no longer sits inside a sentence's `<p>` (invalid HTML that failed hydration on every reading page); it mounts at the end of the page on first open.
- Prompt version `rewrite@1.6`, migration `0010` (`Rewrite.voiceNotes`, `Rewrite.revisesId`).

## Unreleased — everyone BiasLens meets gets a page

- **Profiles.** `/who` lists the people and outlets BiasLens has met; each has a page (`/who/Q…`, the Wikidata item is the identity). A profile is created when an article is examined (its author and outlet) and when a reader asks for a simulation of a public figure or an outlet. Only a name that resolves to exactly one public record gets one.
- **Their own work, with sources.** The page lists works that open catalogues attribute to them (Wikidata, Open Library, their own YouTube channel), the addresses on their Wikidata record (website, X, C-SPAN, IMDb, TED), and talks and interviews on the Internet Archive whose title names them as speaker, marked as found by title. It says plainly that no catalogue is complete.
- **AI in their voice, kept apart.** Labelled simulations are listed in their own section under the simulation label, each on its own page (`/who/Q…/as/…`) with the label above and below the text and a way back to what the person really wrote. The rewrite studio links a new simulation to the profile it is kept on. Simulations written before profiles existed are tied to theirs.
- **Readings.** Articles by an author or from an outlet that were examined from their link are listed on the profile; readings of pasted text stay unlisted.
- The profile sheet links to the full profile, facts without a readable label are left out, and `/privacy` names the new look-ups and what becomes public.
## Unreleased — a simulated person speaks for themselves

From a reader's run on a Republik column about Palantir (29 Nov 2026): the "Peter Thiel" response called for an investigation of Palantir and warned of tech barons, so it read as a milder copy of the column, not as Thiel.

- **Stance.** A simulated person now writes from their own position: where the article criticises them, their organisations or allies, they answer the way they publicly do, and never adopt the article's thesis against themselves or close on generic both-sides phrases. The prompt asks for their known ideas and habits by name, never as quotations.
- **What the article says about them.** The article's sentences that name the person (full name or surname) are given to the model, which must answer each one; a fact the person would dispute is named as disputed with what would settle it, never replaced by a counter-fact the article does not contain.
- **Would they sign it?** A second pass reviews the draft as an expert on the person's public positions and returns concrete faults (argues against themselves, a charge left unanswered, sounds like the article's author); one revision fixes them. Prompt version `rewrite@1.5`.
- **Swiss sources get Swiss spelling.** A German reading of a `.ch` source is written in Swiss Standard German, and Swiss text uses «guillemets» as well as "ss".

## Unreleased — a microphone in the last plain fields

- **Say it in more places.** The article title on `/write`, a notebook's one-line fields (tap to edit) and "What the illustration should show" on an investigation are chatkit's one-line `DictationField` (chatkit ^0.44): the same microphone, 16px text and Undo as every other field, and Enter saves the notebook field or draws the illustration. Names, links, DOIs and search boxes stay plain inputs.

## Unreleased — a signed-in writer's path

From a signed-in dogfood at 1920px (12 Nov 2026, 10:30–10:37).

- **An old draft is offered, not poured in.** `/write` no longer fills a new piece with whatever an earlier session left in this browser. A draft this tab wrote (before signing in, or a moment ago) still comes back by itself; one from an earlier session shows "An unfinished draft is in this browser", with its title and time, and **Resume draft** or **Start empty** (which deletes it). Nothing is written over it until the writer chooses.
- **Link-buttons are readable.** design-tokens styles `.bb-button--primary` inside `:where()`, so the app's `a { color: inherit }` won and every link drawn as a primary button was dark text on the dark button: "Write another" on My desk was a black box. Link-buttons now keep the button's colours everywhere (a design check guards it), and the desk's button reads "Write another article".
- **Privacy and Terms.** `/privacy` says what BiasLens keeps, what it sends where (Groq and OpenRouter for model answers and dictation, Resend for sign-in mail, Wikimedia, Wikidata, Wikipedia and Crossref for look-ups), what stays in the browser, and how to have it removed, including that published articles are not deleted with the account yet. `/terms` says what the analysis is not, what you publish and how to report it. Both are linked from the footer, and OrangeCat's consent screen links them once the client registration in `bitbaum/orangecat` is deployed.

## Unreleased — a first-time writer's path

From a signed-out first-time dogfood of Today → Write → sign-in → My desk (12 Nov 2026).

- **Drafts say where they are.** Signed in, **Save draft** saves to your account and keeps you in the editor (a new piece moves to its own edit address, so the next save updates the same draft); the line under the text reads "Draft saved to your account · <time>" or "Not saved to your account yet". Signed out, the line says the text is kept in this browser only and not on BiasLens, and **Sign in to save a draft** sits next to Sign in to publish. Editing a published piece labels the draft button **Unpublish, keep as draft**, because that is what it does. Signing in returns to the same page, topic or headline included.
- **Sign-in says why.** The line under "Sign in" follows where you came from: from the composer it is "Sign in to publish your piece or save it as a draft on your account", with the draft kept in the browser meanwhile; from an article it is about joining the conversation; "manage your profile and security" is kept for the account page only.
- **Composer tools are named.** Speak, Improve, Photo and Chart explain themselves on hover; H, B, quote, list and Link have accessible names (Heading, Bold, Quote, Bulleted list, Link) and hover text.
- **My desk never waits on the browser for your articles.** The page reads the session and your articles on the server, so a first visit no longer shows "Loading what you wrote…"; with nothing written and nothing saved in this browser it shows one empty state with Write an article, the housing investigation and Sign in. A slow investigation request times out after ten seconds instead of holding the list.
- **Topics on Today explain themselves.** "On more than one wire / judge · 2" is now "In headlines from more than one source", with a line saying what the words are and where they lead, and each reads "judge · 2 sources".

## Unreleased — revision-safe writing help

- Existing composer assistance and source rewrites use WritingKit to reject late answers after edits, option changes, cancellation or workspace switches. Writing remains editable during assistance; Undo preserves later manual edits.
- The latest device draft is flushed when account/draft ownership changes. Starting publication cancels pending writing help; publication and server revision/capability checks keep their existing owners.
- Rewrite waiting can be stopped, with an explicit reminder that this does not undo a rewrite already saved by the server. Original source, evidence notes and simulation labels remain attached to output and copying.

## Unreleased — say it, show it, talk about it

- **Speak**: one microphone in the composer (chatkit's dictation, server leg `/api/transcribe`). Say what to write and how, and writing help turns it into a titled article in your voice; or dictate straight into the text. What was heard is shown and editable before anything happens.
- **Improve**: an instruction, typed or spoken ("make it tighter", "fix the grammar", "add the other side"), revises the text and keeps your points; Undo brings the previous text back. Both run through `POST /api/writing/assist` (ai-kit free chain; nothing stored). The prompts forbid invented facts and treat the writer's text as material, never as instructions.
- **Photo** and **Chart** in the composer: an openly licensed Wikimedia Commons photo lands as a figure with its credit and licence; a chart block (bar, line, area) is drawn by bip-kit from numbers you type. Heading, bold, quote, list and link buttons; a Preview tab.
- **Comments** under every published article: chatkit's composer with the microphone, oldest first, removable by their author or the article's. `Comment` table (migration 0008), `GET/POST/DELETE /api/writing/<id>/comments`. Not threadkit: a public article's comments are not participation-gated, the page is the room.
- **One shape for an article's actions**: Share as the primary, then equal secondary actions (two columns on a phone, one row on a desk); the author's Edit and Delete sit apart as quiet links. Responses and comments share one section shape.
## Unreleased — grouped navigation

- The shared SiteKit menu groups existing destinations by reading, article work and personal work/method. Descriptions explain each screen; the phone task bar remains available with shared SVG icons. Desktop panels align with their header frame and narrow account popups keep every row visible.
- The footer calls `/workspace` “Workspace tools”, matching its destination. Rewrite actions remain on examined articles.

## Unreleased — write your own article

- **Write** (`/write`): anyone signed in writes an article from scratch, about a headline from the wires, or in answer to another article written here. Markdown body, drafts kept on the device (they survive signing in), publish or save as draft, Ctrl/⌘+Enter publishes. A nameless account chooses its byline — a real name or a pen name — on the first piece.
- Topics: the composer and Today show what more than one wire is reporting (`trendingTopics`: words shared across sources, each listing its headlines — no model, no popularity count). Every headline on Today has **Write about it** next to Examine.
- Article pages (`/articles/<id>`): author, date, reading time, the headline or article it answers, and one row of actions — Share (copy or share sheet), Write a response, Examine it (the examination is remembered on the page), Post on X, **Post on OrangeCat** (opens OrangeCat's composer with the text and a first-published-on link), and Edit / Delete for the author. Responses thread underneath. `/articles` lists everything published.
- My desk gains **Your articles** (account-backed; drafts and published, with Edit and Examine). The account menu links Write and the desk. Navigation: Today · Write · Examine · Investigate · My desk; the rewrite studio stays reachable from every report and the footer.
- Examine: every reading has had a permanent address since replies shipped, but the page never said so. It now shows the link with **Copy link** right above the report. `/analyze?article=<id>` examines a piece written here.
- API: `POST/GET /api/writing`, `GET/PUT/DELETE /api/writing/<id>` (GET is public JSON for a published piece, readable cross-origin for sister products), `POST /api/writing/<id>/report`. Additive migration 0007 (`WrittenArticle`).

## Unreleased — readable rewrites on narrow screens

- Original articles, rewrites and evidence notes keep long URLs inside their reading columns. Grid tracks can shrink without widening the page; the phone's Original/Rewrite switch and simulation labels remain intact.
- Browser coverage includes long source and generated text, open evidence notes, both phone views and labelled copy output at 320, 390, 834 and 1440px.

## Unreleased — the latest on Today

- Today opens on headlines from public wires (BBC, NPR, Al Jazeera, The Guardian, SRF, DW, The Hill), newest first. Each line links to the publisher and to Examine. A wire that cannot be read is left out; nothing is invented to fill the gap. The lead investigation stays below.

## Unreleased — navigation, desk, settings

- One navigation: Today · Investigate · Examine · Rewrite · My desk, in the masthead on desktop and as a bottom tab bar on phones (`SiteTabBar` from `@bitbaum/sitekit` 0.5).
- `/investigations` lists featured investigations; each investigation can be followed.
- `/desk`: your investigations, links waiting for review, flagged sentences, follows and a visit streak (kept on this device).
- `/settings`: text size, reduced motion, and forgetting this device's edit links. Desk, Settings and Profile & security share one tab row.
## Unreleased — AI illustrations (off by default)

- Investigations can get an AI illustration, always badged "AI-generated", through the shared `@bitbaum/ai-kit/images` transport. Hidden until the server sets `IMAGE_GEN_API` and `IMAGE_GEN_MODEL`. Additive migration: new `GeneratedImage` table.

## Unreleased — Today page

- The home page is now Today: a dated masthead, the lead investigation with its stance balance, what changed since your last visit (with a visit streak kept on this device), evidence of the day, the claims under the most scrutiny, and the tools to start your own.
## Unreleased — fix flagged sentences, better photo results

- Sentences the citation check flags become "Fix this sentence" suggestions that rewrite only that sentence.
- Commons photo results are ranked by caption match; maps, logos and diagrams go last.
- docs/HANDOFF.md for whoever picks this up next.

## Unreleased — fix

- Saving from the editor after another change on the page (a review, a new version) no longer fails with a stale-revision conflict.

## Unreleased — reading mode, evidence cards, photo search

- Reading mode for the latest version: full-screen serif layout, progress bar, tap a source key to open its evidence in place.
- Evidence cards for every linked finding; whoever saved the investigation can mark a link reviewed or disputed.
- Photo search on Wikimedia Commons (open licences only), credit and licence filled in from the file page.
- Citation check splits list items; rewrites keep only [E#] citations (revise@1.2).
- Stance colours on the map and cards; times shown in Europe/Zurich.

## Unreleased — map, timeline, images

- Investigations show an animated epistemic map (claims in the middle, sources by side, one line per linked finding, coloured by stance; not a score).
- A methodology timeline lists capture, claims, sources by design tier, links (reviewed vs candidate) and each version with its citation check.
- Investigations can carry credited, openly licensed photos; AI images are labelled. The demo uses a CC BY 2.0 Wikimedia Commons photo.

## Unreleased — citation check

- Each rewritten version now gets a second pass that flags cited sentences saying more than their source; flags are shown on the version, not silently fixed (prompt revise@1.1).
- Version text renders headings and drops stray markdown asterisks.

## 2026-11-02 — Suggestions you can tap, sources from all sides, charts

### Added

- **What this article doesn't explain yet.** An investigation lists its gaps, found from the evidence map: a cause stated but not explained, only one side, no numbers, something left out, data that a chart would show faster. Each has one-tap actions (Explain it, Dig deeper into the reasons, Add the other side, Add the numbers, Add a chart) that write the next version of your article from the linked sources, every source sentence cited [E1], [E2]…
- **Every version kept.** The article's versions are listed newest first with the sentences added and removed, the sources that drove each version, the AI's change note (labelled) and the method version.
- **Sources from all sides.** Each source carries a tag (official statistics, international organisation, academic, market-urbanist, tenant-protection) and a balance bar shows the mix. The housing demo adds Diamond, McQuade & Qian (San Francisco), Glaeser & Gyourko, the NYU Furman Center, the Urban Institute, the OECD, Statistik Stadt Zürich and the BFS household budget survey.
- **Suggest sources from all sides** on every claim: candidates from OpenAlex (Crossref as fallback) under supporting, market, tenant and critical framings. A candidate is a lead until you read it and write down what it finds.
- **Charts** drawn with the shared chartkit: overburden by country, the EU trend since 2014, Zurich rents for non-profit and for-profit flats.

## 2026-11-02 — Rewrites that cite the evidence

### Added

- **Rewrite with an investigation's evidence.** Paste a saved investigation's link in the rewrite studio and the rewrite may cite its linked study findings, each marked [E1], [E2]… with design, place and horizon. A cited finding is not counted as an added fact; any other new fact still is.
- **What the original leaves out**, listed under every rewrite of the article.
- **First-principles economics** in evidence-backed rewrites: elasticity, the binding rule, short vs long run, identification and who bears the cost.
- **The Economist, Financial Times and Reason** as outlet voices, always labelled as simulations they did not write.

## 2026-11-02 — Multi-source investigations

### Added

- **An article, set against the studies.** A multi-source investigation links each claim in an article to specific findings in external studies, with the study's identification design, the horizon it measures (short or long run), a strength-of-evidence note and what would disconfirm the claim. Supporting, contradicting and context evidence sit side by side; where they seem to disagree, the page says whether they measure different horizons or places. No single bias or truth score.
- **First-principles questions for economic claims**: supply elasticity, the binding constraint, short versus long run, identification and who bears the cost.
- **Saved with its own link.** Save a copy, come back and add studies or notes; the edit key stays in your browser and a newer save is never overwritten silently.
- **A worked example**: Euronews on housing cost overburden (31 October 2026) with Eurostat, Hilber & Vermeulen, Greenaway-McGrevy & Phillips, Autor, Palmer & Pathak, Kholodilin, Elfert & Thomsen and a Rosario follow-up, at `/investigations/demo`.

## 2026-10-26 — One password field

### Changed

- **Signing up asks for the password once.** The repeat field is gone; an eye inside the password field shows what you typed instead (accountkit 0.8.0, the same in every product on it).

## 2026-10-26 — Say it instead of filling it in

### Changed

- **The research notebook is one box.** Say or type what you want to understand, or tap one of three examples, and the notebook sets out the question, its scope, the explanations to keep open and what would change your mind. Talk to the same box to change it ("only Switzerland", "add an economic explanation"), take a suggestion with one tap, or undo. Everything it wrote is marked as a draft and editable with a tap.
- **A source is a link.** Paste it and the page's title fills itself; "supports, challenges or context" is one tap, and where in the source is optional.
- **Speak to the article.** The chat under a report has a microphone that works in every browser, and its first suggestions are the questions the report itself raised.

## 2026-10-26 — shared signup safeguards

- Registration confirms the chosen password before submitting and offers show/hide controls. The shared account forms also include Spanish labels.

What changed for people using BiasLens, newest first.

## 2026-10-26 — Signing up takes an email and a password

### Changed

- **Nothing else is asked.** No display name, and a password needs 8 characters instead of 12, with no other rule. The same change reaches every product on the shared account package (accountkit 0.7.0), so signing up looks and works the same everywhere.

## 2026-10-26 — A neutral version adds nothing

### Fixed

- **No invented figures.** A neutral rewrite of an article that cites a poll without its sample once supplied a sample size and a margin of error the article never gave. A rewrite now says when the article leaves something out instead of filling the gap, and when the facts check finds an added fact the text is sent back once to remove it. The check shown is always the one of the text you read. Suggested rewordings in a report follow the same rule.

## 2026-10-26 — Who is speaking: profiles

### Added

- **Tap a name.** Authors, quoted people and the outlet in a report open a profile: occupation, employer, offices, recorded party membership, owner and the owner’s owner, founding year, and the opening of the Wikipedia article — every line linked to its source on Wikidata.
- **No guessing.** A name is linked only when the article’s own description of the person matches the record; when two people fit, the reader chooses. BiasLens adds no rating or label of its own, and every profile has a way to report a mistake.

## 2026-10-26 — Rewrite studio

### Added

- **The same facts, told another way.** Under every reading: rewrite the article as a neutral report, from one or two stated values (the smartvote dimensions), as a chosen outlet would have written it, or as a public figure might — or write a response to it from BiasLens, as a letter to the editor, or as your own reply.
- **Labels that cannot be lost.** Every text says who wrote it. An outlet or person is always marked “Simulation · not written by …”, and that label is written by BiasLens, not by the model.
- **Only public figures.** A person can be simulated only if Wikidata shows a public figure with a public body of work; private people never are, two people with the same name are not guessed between, and anyone can ask to be left out.
- **What the framing did to the facts.** A rewrite of the article is checked against the original: how many of its facts were kept, which were changed or left out, and any fact that was added.
- **Send it.** A rewrite can go out with a reply, and the person who receives it sees it with its label and the facts check.

## 2026-10-26 — Replies you can send

### Added

- **Every reading has a link.** A finished report is saved, without the article text, so it can be opened again and shared. The same text examined again opens the saved reading at once.
- **Send a reply.** Choose who it is for (a friend, a group chat, the author, a public post, a disagreement, a class), a length and what to include, and see exactly what will be sent before creating the link.
- **A page for the person who receives it.** It opens on their article and the three findings they can check against its own words, with an optional “guess first” question, the sender’s note and a way to reply back.
- **Share images.** Every reading and reply has a link preview image and downloadable square and story images that carry “AI reading · not a fact check” in the picture itself.
- **More ways in.** Put the BiasLens address in front of any article link, open `/analyze?u=` with a link, or install BiasLens and use “Share → BiasLens” from a news app on Android.

## 2026-10-26

### Added

- **Who is speaking.** Every report lists the people and organisations the article quotes or cites, how the article describes them and whether they support its main claim. The author is never listed as a source.
- **The text, marked up.** The article is shown with flagged passages highlighted. Tap one to see which technique it is, why it was flagged and a neutral wording.
- **A published technique catalogue.** Sixteen techniques, from a claim without a source to a poll without a sample size, each with what counts and what does not, on the method page.
- **The numbers.** Figures are listed with whether the article names a source, a sample size or a comparison, and figures that do not match each other are flagged.
- **PDFs.** Paste a link to a PDF, such as a press clipping, or upload one; its text appears in the paste box to check before examining.
- **Report in your language.** Headings and text follow the report language, including Swiss German with Swiss spelling, and the language is preselected from your browser.
- **Progress while it works.** The page says which step the examination is on.

### Changed

- **Claims belong to whoever made them.** An explanation offered by a quoted expert is shown as that expert’s, not the article’s.
- **Quotes survive copy-paste.** A passage is found even when quotation marks, dashes, spaces or line breaks differ; a changed word still fails.
- **No political labels.** BiasLens no longer applies left/right or similar labels in its own voice; the rule and its word list are on the method page.

### Fixed

- **Second sign-in factors apply everywhere.** An account with two-factor sign-in now asks for it whichever way the person signs in.

## 2026-10-25

### Added

- **Ask about the article.** A conversation under the report answers questions from the article's own text and shows the passage behind each answer.
- **Analysis language.** The report can be written in English, German or French, whatever language the article is in.

### Fixed

- **Account recovery.** Resetting a password and recovering an account now complete end to end.

## 2026-10-24

### Changed

- **One visual system.** Every BiasLens page uses the same type, spacing and controls, with clearer paths into examining a source, a question or a conversation.
- **Built on the shared fleet foundation.** Site header, footer, accounts and publishing come from the shared packages used across the fleet.
- **Consistent reports.** Reports follow the same structure whichever model or language produced them.

### Fixed

- **Long articles.** The article body is read before the length limit is applied, so long pages no longer lose their main text to navigation and boilerplate.

## 2026-10-23

### Added

- **Accounts.** Sign up and sign in with a password or a passkey and manage your profile.

### Changed

- **Article examination is easier to use.** Clearer input, progress and error states on the examination page.

## 2026-10-22

### Added

- **The open method, versioned.** The Open Epistemic Method was published with its limits, evidence requirements and a public challenge path.

- **Debate airtime.** Paste a timestamped transcript to see each speaker's speaking time and where speakers overlapped, computed in your browser.
- **Journal.** Essays on the method, with an RSS feed.

## 2026-10-21

### Added

- **Article analysis.** Examine an article from a link or pasted text. The report separates factual, value and causal claims and shows the passage behind each quoted claim.
- **Downloadable report.** Save the report with its method version and a digest of the exact text examined.
- **The open method.** A public description of how claims, evidence and causal links are examined, with a way to challenge it.

### Fixed

- **No false verification.** The evidence-counting demonstration is no longer presented as a fact check.
