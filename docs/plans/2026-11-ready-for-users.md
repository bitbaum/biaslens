# BiasLens: ready for users, customers and investors (29 Nov 2026)

Status: step 1 built with this document. The rest is planned. Owner: G.

## Where it stands (walked on the live site, phone and desktop, 29 Nov 2026)

Works: examining an article from a link, the report, the rewrite studio,
simulated voices with marked assumptions, profiles, replies, writing and
publishing, sign-in. No page overflowed on a phone; no page threw an error.

What stood between a stranger and using it:

1. The home page was a news feed titled "Today on BiasLens". It did not say
   what BiasLens is, and there was nowhere to put a link. On a phone the link
   field on `/analyze` sat below the first screen.
2. Nine doors in the menu for one job (Examine, Investigations, Research
   notebook, Workspace tools, Conversations, Write, Articles, My desk, Who is
   speaking). `docs/plans/2026-11-one-loop.md` phase 1 (one article page) is
   not built.
3. A report on a phone is eleven screens long, with the studio at the bottom.
4. Simulated voices on the free models do not sound like anyone (measured
   twice on one article). A reader's own key and a capped paid model are
   built (#240); nothing is switched on yet.
5. No `/about`, no price, no way for a team to ask. `robots.txt` and
   `sitemap.xml` answered 404.
6. No usage numbers at all, so no answer to "how many people use it".
7. (Simulations: now per account, counted from the `Job` table.) Limits are per address and per hour in one process's memory (8 readings,
   6 rewrites): fine for a beta, wrong for a class of thirty behind one router.
8. Paywalled sources refuse the reader (Republik, 403); pasted text works but
   stays unlisted.

## Definition of ready

### For a reader (B2C)

- [x] The first screen says what it is and takes a link (step 1).
- [x] `/about` says what it is, what it is not and what it costs (step 1).
- [ ] One article page: Read · Check · Voices · Reply; the studio one tap from
      the top. (Done: a report's first screen is its three main findings, with
      "How would X answer?" for the people it names.)
- [ ] The menu has five destinations; the other doors redirect.
- [ ] A signed-in reader keeps their readings, simulations and replies across
      devices (the desk is per browser today).
- [ ] A simulated voice a named person would sign, measured by the eval, on a
      model that can carry it.
- [ ] A paid pass (paykit, through OrangeCat) lifts the limits and uses the
      strong model; the free tier stays useful.
- [ ] Deleting an account deletes its articles and comments.
- [ ] Every failure names a next step (limit reached, source refused,
      model busy), checked on a phone.

### For a customer (B2B)

Three candidate customers; which one first is the owner's call.

| Who | What they would pay for | What it needs |
| --- | --- | --- |
| Schools and media-literacy teaching | A class examines the same article, compares readings, writes replies | Class codes, no student accounts, limits per class not per router, printable dossier |
| Newsrooms and journalists | Check a draft before it runs: missing voices, unsourced figures, how the people in it would answer | Private workspace, drafts never listed or used anywhere, own-model or contracted model |
| Communications and public-affairs teams | See how coverage argues about them and prepare a response | Monitoring of sources, saved voices for their own people, export |

Common to all three:

- [ ] Workspaces with members and roles (accountkit), private by default.
- [ ] An API with keys and a per-key meter (limitkit), documented.
- [ ] Terms for organisations: what is stored, where, for how long; a data
      processing agreement; Swiss hosting stated.
- [ ] Invoicing in CHF by bank transfer for organisations (a pass paid in
      Bitcoin does not fit a school's accounts).
- [ ] A named contact and a response time.

### For an investor (fundraising)

- [x] Honest usage numbers, public (`/numbers`, step 1). Counting starts
      29 Nov 2026; there is no history before it.
- [ ] Four weeks of numbers, plus what readers did next (reply sent,
      simulation asked, came back), still without tracking anyone.
- [ ] Ten conversations with people from one candidate customer group, written
      up: what they do today, what they would pay.
- [ ] A one-page memo and a short deck: problem, product (live link), why now,
      numbers, customers spoken to, model and cost per reading, what the money
      is for, risks (impersonation, publisher terms, model cost).
- [ ] The legal position on simulating real people and on quoting articles,
      written by someone qualified, not by BiasLens.
- [ ] Unit economics: the measured cost of a reading and of a simulation on
      the chosen model, against the price of a pass.

## Order of work

1. **Front door** (this change): home says what it is and takes a link;
   `/about`; `robots.txt`, `sitemap.xml`; anonymous usage counts and `/numbers`.
2. **The voice eval**, then switch on the strong model: the product's claim
   is that a named person would sign the text.
3. **One article page and five destinations** (one-loop phase 1).
4. **Accounts that keep your work**, account deletion, limits per account.
5. **The pass** (paykit) and a price on `/about`.
6. **The first B2B slice** for the customer the owner picks.
7. **Memo and deck** from four weeks of numbers and the conversations.

## Decisions for the owner

- Which B2B customer first.
- Price of a pass, and whether organisations are invoiced in CHF.
- What is being raised, from whom, and by when: it sets how much of step 7
  is needed and how soon.
- Whether profiles and simulations are indexed by search engines.
