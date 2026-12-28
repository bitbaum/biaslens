# Roadmap

- created_date: 2026-10-26
- last_modified_date: 2026-12-28
- last_modified_summary: Every model call asks through one door and says who asks, what for and that a person is waiting.

BiasLens shows how an article argues: who speaks, which claims rest on what, and
which techniques shape the reader's conclusion. Then it lets a reader send a
reply worth reading. The build plan behind these items is
`docs/plans/2026-10-report-v2.md`. It carries no delivery dates; a checked
milestone means the capability is implemented and verified, not merely proposed.

## Ready for users (Nov 2026)

See `docs/plans/2026-11-ready-for-users.md`: what a reader, a paying organisation and an investor each need before BiasLens is ready for them, and the order of work.

- [x] A front door: the home page says what it is and takes a link; `/about`; `robots.txt` and `sitemap.xml`; anonymous usage counts on `/numbers`
- [x] A back office at `/manage`: suggested profiles, who runs BiasLens, what works, the counts
- [x] Share a simulation or a profile in one tap, with a preview image that carries the label; a nine-entry menu regrouped around what a reader does
- [x] Share a saved reading in one tap (native sheet, copy link, WhatsApp, Telegram, X) and open today's headline as an examination here
- [x] A first visit to Voices, Write and Desk asks for one action
- [x] The voice eval (`pnpm run eval:voices`, 14 sourced cases, code checks and a judge); first baseline on the free chain
- [x] First fixes from the baseline: no figures from the speaker's own record unless the article reports them; missing marks retried and shown
- [ ] A full baseline on all 14 cases, with a judge on a different model; then the strong model switched on
- [x] A simulation says which signed-in reader asked for it or brought it; suggested voices are tappable from a simulation
- [x] Voices from history answer as labelled thought experiments
- [x] Journal posts can be posted on OrangeCat in one tap (bip-kit cross-post)
- [x] Shared article source with OrangeCat: hood folds, series pages, canonical URL; import/export behind `FEATURE_ARTICLE_IMPORT`
- [ ] Change the tone or length of a simulation, or ask for another take, in one tap
- [x] The product's name used from one place everywhere (`src/lib/config/brand.ts`), so a rename is one change; a test keeps it there
- [x] A voice answers a voice: the argument as one page people send each other (`/argument/<id>`), with a public recent-arguments feed on `/who`, interactive continuation (`ContinueDebate`), and turn-by-turn Listen playback
- [x] A voice stands by the organisations it founded, runs or chairs (read from Wikidata), and may agree with the voice it answers
- [x] The AI voice of an own profile argues only from what its holder stated, and asks for that first
- [x] Claim a profile with a code read back from the X account or website its public record lists; pending, verified, revoked
- [x] "My voice" for a verified owner: approve a simulation, correct one by voice, publish an own answer; stated positions feed later simulations
- [x] One-tap tone and length on a simulation: sharper, calmer, shorter, longer, another take
- [ ] The rest of the data model in `docs/architecture/voices-system.md`: one table for every published piece (jobs with a worker: done)
- [x] One languages package for the fleet (`@bitbaum/langkit`), with BiasLens as its first user; the report language a reader chose is remembered
- [x] Follow a person, an outlet, an organisation or a country; a feed on My desk of what was read and written here about them
- [ ] Follow a topic; what they published elsewhere (feeds of their outlets and authors)
- [x] Simulations and rewrites run as queued jobs, off the web request, with a daily allowance per account (per address when not signed in)
- [x] Readings run as queued jobs too, with their own daily allowance; the article text is cleared once read
- [ ] Accounts that keep a reader's work across devices; account deletion
- [x] A front door that looks the part: "Question the news." over a credited photograph, editorial About and Method, pages in English, German and French, a dashboard desk
- [ ] Site photographs and writers' pictures served from R2 (code and scripts ready; the public domain and the upload env are the operator's)
- [ ] The profile pages, the voices index and the writing tools' panels in German and French
- [ ] A paid pass (paykit) and a stated price
- [ ] The first slice for a paying organisation
- [ ] Memo and deck from four weeks of numbers and customer conversations

## Direction (Nov 2026): one loop

See `docs/plans/2026-11-one-loop.md`. BiasLens becomes one simple loop: a feed from followed sources, one paste box, one article page with Read · Talk · Check · Rewrite, chosen lenses always labelled, and outlet track records under the Open Epistemic Method (no per-article bias score). Earlier items below are absorbed into this.

- [x] Grouped descriptive navigation through SiteKit, with keyboard and four-width acceptance
- [x] A reading's first screen: its three main findings, then "How would X answer?" for the people it names, before the long report
- [x] The long report folded behind one button; passage links and deep links open it
- [ ] Phase 1: one article page, global paste box, sitekit nav, retire duplicate doors
- [ ] Phase 2: Talk (chatkit) with Explain / Dig deeper / What's missing chips
- [ ] Phase 3: source registry, follow sources, Today feed, paywall headline mode
  - [x] Today leads with headlines from public wires tagged by place and language, each linked to Examine
  - [x] Followed places (with Solon places SSOT lookup), topics, feed languages, and custom RSS feeds personalize Today alongside followed profiles; one-tap `?place=` edition switcher on Today and `/who`; Russian (`ru`, `/ru`, Cyrillic matching) supported end to end
- [ ] Phase 4: chosen lens and tailored rewrites, always labelled (reader default lens in Settings, custom stated premises in RewriteStudio, arbitrary outlets, and turn-by-turn Listen mode on debates and rewrites)
- [ ] Phase 5: outlet track records and visible method changelog
- [ ] Phase 6: profiles on Loki (fix stale "bias scores" text), OrangeCat and Solon

## Writing (Nov 2026)

- [x] WritingKit lifecycle adoption in the existing composer and source rewrite studio, with revision-safe responses and guarded Undo


BiasLens is also where you write, not only where you check: the wires suggest what is happening, you say what you think, the evidence checks it, others answer.

- [x] Write an article from scratch, about a headline, or in response to another; publish, share, edit, delete
- [x] Topics across the wires on Today and in the composer; "Write about it" on every headline
- [x] Article pages with responses threaded underneath; `/articles`; Your articles on the desk
- [x] Examine your own article; the examination is remembered on its page
- [x] Post on OrangeCat (its composer imports the piece with attribution)
- [x] Comments under an article (chatkit composer with the microphone); author notification is next
- [x] Speak to write: a spoken brief becomes a draft; dictate into the text; improve with an instruction, with Undo
- [x] Photos (Commons, credited) and charts (bip-kit) from the composer; preview tab
- [x] First-time writer path (dogfood 12 Nov 2026): Save draft to the account that stays in the editor and says when it saved; an honest browser-only line when signed out; sign-in says it is for publishing; named, hover-explained composer tools; a desk that loads on the server with a real empty state; topics on Today that explain themselves
- [x] Signed-in writer path (dogfood 12 Nov 2026): earlier drafts offered with Resume or Start empty; readable link-buttons; /privacy and /terms
- [x] Deleting an account deletes the person's articles, comments, texts they brought, claims and positions; their approvals come off, and simulations they asked for stay unsigned
- [x] Author profiles behind `FEATURE_AUTHOR_PROFILE` (off): `/author/<handle>` with a masthead, the writer's published pieces and one Write action for the writer; edited in settings or on the page; bylines link to it; `/cato` is the owner's (Dec 2026)
- [ ] Turn on author profiles once the owner has claimed `cato` and reviewed the page
- [ ] AI illustrations in the composer once the server sets IMAGE_GEN_API / IMAGE_GEN_MODEL
- [ ] Notify the author of a comment or a response (mail-kit)
- [ ] Several bylines under one account (Morulia "lives"), so a person can write under more than one name
- [ ] Followed sources feeding the topic suggestions; a daily "write about this" prompt
- [ ] Reactions and reader counts shown honestly (per link, never a popularity score)

## Now

### A report worth reading

Every finding points to a passage in the article, and every voice is named with
who they are and whether they support the main claim.

- [x] Long URLs stay within original/rewrite reading columns, with phone comparison and labelled-copy browser coverage
- [x] An evaluation harness and rubric that score reports before and after every method change
- [ ] A test set of about twelve real Swiss and English articles in it
- [x] A published catalogue of writing techniques, each with what counts and what does not
- [x] Quotes found even when a PDF or a copy-paste changed the spacing, hyphens or quotation marks
- [x] Articles read from PDF links and uploaded PDFs, including press clippings
- [x] Claims attributed to the person who made them, not to the article
- [x] Figures checked for a source, a sample size and contradictions within the article
- [x] The article shown with its passages highlighted, one tap to see why
- [x] The report in the reader's language, including Swiss German
- [x] The report in the chosen language end to end (reading, rewrite, questions), the site around it in the reader's
- [x] A home page with one action, a header with visible navigation, a reading that unfolds
- [x] Errors, the method line and voice descriptions in the page's or report's language; the report language chosen beside the home link box
- [ ] `<details>` blocks in articles (needs bip-kit and chatkit first)

## Next

### Replies you can send

Someone sends you an article. You send back BiasLens's reading of it, as a
one-line message, an image, a short brief, a full page or a document, and the
person who opens it sees something they had not noticed within ten seconds.

- [x] Saved reports with their own link
- [x] A reply page made for the person receiving it
- [x] Reply lengths for every occasion: one line, a short brief, a full page
- [ ] A printable dossier of a reading, for classes and letters to the editor
- [x] Share images for messages, posts and stories
- [x] Open any article by putting the BiasLens address in front of its link, or from the phone's share menu

### Who is speaking

- [x] Profiles of authors, quoted people and outlets from sourced public records, with a source on every line
- [x] A page for every author, outlet and simulated voice: public record, works from open catalogues with their sources, readings of their articles, and labelled AI simulations kept apart from their own work
- [ ] A journalist's articles on their profile, from outlet feeds and sitemaps by byline
- [ ] Interviews, podcasts and videos beyond the Internet Archive (podcast indexes, broadcaster archives), each attributed by a record, not a title
- [ ] Profiles for quoted people, and for people without a Wikidata item
- [ ] A reader can add a missing work with its link; shown as added by a reader until checked
- [x] What BiasLens reports on an author's or outlet's articles show, with the number of articles and its limits stated

### Rewrite studio

- [x] A neutral version of the article that fixes the flagged passages
- [ ] Each change in the neutral version linked to the passage it fixes
- [x] A response to the article: from BiasLens, as a letter to the editor, or as a draft of your own
- [x] The same facts written from stated values (the eight smartvote dimensions) instead of a political label
- [x] "How would this outlet write it", always marked as a simulation (any outlet from Wikidata or named directly, beyond the quick presets)
- [x] "How would this public figure answer it", only for people with a public body of work, always marked as a simulation
- [x] A check that a rewrite kept the original facts and added none
- [x] Rewrites that cite findings from a linked investigation, each marked, and list what the original left out
- [x] Simulated people answer from their own stance: what the article says about them is passed in, and a second pass asks whether they would sign it
- [x] A simulated person may go beyond their public record; every position is marked as from the article, from their record or assumed, with the reason one tap away
- [x] A reader can change an assumed position and have the text written again, marked as changed by a reader
- [x] A person simulation always shows either its notes or a plain line that they could not be made; a cut-off or empty notes answer is tried again
- [x] A simulated person never denies their own job or role (checked by code, refused if it stays); no rebuttal by numbers; suggested voices checked against Wikidata and described by it
- [x] The article a simulation answers is a link; each note links to a web search for the passage, the article and its reading
- [x] Ask AI about a passage, from the passage, answered from the article's own text
- [x] Suggested voices link to their profile or to a search for them
- [ ] Every name in a reading links to its profile
- [x] The model that wrote a simulation shown on its public page, with a page per model: maker, size, open weights, licence, each with its source
- [x] The list of free models is what this server asks now; a model no longer asked keeps its page and says so
- [ ] A paid plan with a stronger model, and the path from a free text to it
- [x] A picture on a profile, from Wikimedia Commons with its credit, never stored here
- [x] Find a person or outlet on the public record and open their profile; suggest one that is not there, with sources each checked
- [x] Create your own profile (held by your account); start a profile for a public person not on Wikipedia, from links that name them
- [x] The AI voice of your own profile: drafts you approve, or published without asking if you turn that on
- [ ] Proving a claim on a profile a reader started
- [ ] AI-assisted enrichment of a profile as queued jobs: works, press, facts, each with its source
- [x] Profiles for organisations (companies, parties, public bodies) and countries, with their own facts; names in facts link
- [ ] An organisation's own statements on its profile (its claimed answers, as press releases)
- [ ] Pictures served through Cloudflare (a cache in front of Commons, and object storage for images made here, which are still in the database)
- [x] Free voices ordered strongest first; a person the article does not name comments from outside and speaks for no one
- [ ] Order of free voices measured by the eval, not by live texts
- [ ] The Rudas and Karp cases of 1 Dec 2026 in the voice eval, with sourced quotes; a simulation refused when the public record is too thin
- [x] Suggested other voices to answer an article, named in it or not
- [x] Simulated voices written by the best model allowed: the reader's own key, a capped paid model the server names for a paying subscriber, or the free chain; the text says which
- [x] A simulation written in the reader's own AI app from BiasLens's prompt, or by hand: pasted, formatted, checked and published under a label that says so
- [ ] A stance eval: a set of articles that target the simulated person, scored by a judge pass, run before prompt changes
- [ ] "From their record" notes checked against the profile's catalogue, with the work attached
- [x] A voice answers a voice: chains of labelled responses on one page (`/argument/<id>`)
- [x] Claiming a profile with proof through an address on the person's public record (X account or website, listed for 14 days)
- [x] Approving, correcting or publishing under their own name once the profile is held
- [ ] Proof by mail at an outlet's domain for a journalist, and a person's review for claims no address can carry
- [x] Position memory per profile: stated by the owner, cited from a work, or changed by a reader (only the first two reach a prompt)

### Investigations you can return to

Preserve the path from a question and source through claims, evidence and
uncertainty, while keeping model interpretation distinct from independent
verification.

- [x] Save, revisit and revise investigations across sessions
- [ ] Independent source retrieval with traceable citations
- [x] Compare claims across sources without collapsing disagreement into a single truth or bias score
- [x] Article claims linked to specific study findings, with design, horizon, strength notes and disconfirmation criteria
- [x] First-principles questions for economic claims (supply elasticity, binding constraints, short vs long run, identification)
- [x] Gap suggestions with one-tap rewrites, a visible version history and the sources behind each version
- [x] Sources tagged by side, and candidate sources suggested from several sides (OpenAlex, Crossref)
- [x] Evidence charts from published tables
- [ ] Draft an investigation from a saved reading and attach studies from PDFs
- [x] Animated evidence map and a methodology timeline
- [x] Evidence cards, reading mode, and a person marking a link reviewed or disputed
- [x] Citation check on every version, with a one-tap fix for a flagged sentence
- [x] Credited, openly licensed photos from Wikimedia Commons, ranked by caption match
- [x] AI illustrations through `@bitbaum/ai-kit/images`, labelled, off until the server names a model
- [ ] "Reviewed by" name and time on each review; filter cards by review state

Open decisions: which image model to switch on (needs the server's `.env`, see
docs/HANDOFF.md); whether version pages keep showing the model run id.

## Later

### Conversation analysis you can inspect

The transcript tools keep their limits: an overlap is not proof of an
interruption, and a speaker label is not independently verified.

- [ ] Reviewable source timestamps and correction history on conversation records
- [ ] Audio and video transcription with editable speaker attribution, evaluated before any comparison is shown

### Reasons to come back

- [x] Today: lead investigation, changes since your last visit, evidence of the day, claims under the most scrutiny
- [x] My desk with review queue, flagged sentences, follows and a visit streak (on this device)
- [x] One navigation with a mobile tab bar; settings for text size and motion
- [ ] Desk and follows kept in the account across devices

- [ ] Several outlets' coverage of one story, compared side by side
- [ ] A daily "spot the technique" round with a shareable result
- [ ] Replies that continue as a conversation between the two people
- [ ] Your reports and replies kept in your account

### An open method you can challenge

- [ ] "Disagree with this" on every finding, with corrections shown on the report
- [ ] Published accuracy per technique and per method version
- [ ] Moderated discussion and challenge resolution with a visible record of what changed and why
- [ ] Reproducible records of which model and provider produced a report, without implying that availability means quality

### BiasLens as a publication

- [ ] Regular published readings of the stories people are sending each other
- [ ] Labelled debates: two simulated outlets answer the same facts
- [ ] A newsletter, and audio and video versions of readings
- [ ] An interface for newsrooms and teachers

## Shipped

### Article examination

- [x] Examine an article from a link or pasted text, with an exact passage behind each quoted claim
- [x] A byline never shows a bare role word ("auteur", "Autor/in") as an author
- [x] Ask questions about the article, answered from its text only
- [x] Choose the language of the analysis
- [x] Download a report with the method version and a digest of the examined text
- [x] Examine answers the moment it is pressed; a byline shows only what the page states (Dec 2026)

### Foundations

- [x] A public method that separates facts, values and causal claims, open to challenge
- [x] Timed transcript analysis of debates: speaking time and overlaps
- [x] Accounts with passkeys and two-factor sign-in
- [x] Every model call asks through one shared entrance and says who asks, what for and whether a person is waiting
