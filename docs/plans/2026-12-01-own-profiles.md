# Profiles for everyone: your own, and a person not yet here (plan of 1 Dec 2026)

Status: slice 1 live (#265); the AI voice of an own profile built on `feat/own-voice`. Claiming a reader-started profile is next. Owner's pitch, relayed by the
coordinator: "a profile for every human, a PR department for every human".

## What exists

A profile is keyed by its Wikidata item (`Profile.qid`, `Q…`). It is made when
an article by the person is read, when they are simulated, or when a reader
opens a search match that has a Wikipedia article. Its verified holder (a
`ProfileClaim` proved through an address Wikidata lists) can approve, change
and answer simulations and state positions.

## Identity

- **One id per profile, two forms.** A Wikidata item `Q123`, or a local id
  `L` + a lowercase letter + 11 letters or digits (`Lk3j9x0a2m1q`). A local id
  can never look like a Wikidata item or lexeme (`L123`). `PROFILE_ID` checks
  both; `QID` stays for what must be a Wikidata item (fetching the record,
  works, public-voice checks).
- **Where a profile came from:** `Profile.origin` is `wikidata`, `self` (an
  account made it for itself) or `reader` (a reader started it for a public
  person not on Wikidata), with `createdBy` (the account) and, for `reader`,
  the `sources` that were opened and named the person.
- **A later Wikidata match merges cleanly.** `mergeProfile(local, qid)`:
  if no profile has the QID yet, the row's key changes from the local id to
  the QID, and every table that points at it follows by itself (the foreign
  keys of `ProfileLink`, `ProfileClaim` and `Position` cascade on update);
  `Follow` and the voice inside `Rewrite.voice` are updated in the same step.
  If the QID profile already exists, the local profile's links, claims,
  positions and follows move to it and the local row goes. Either way a
  `ProfileAlias` row keeps the old id, so old links redirect.

## Your own profile (`origin: self`)

- Any signed-in account can create one profile for itself: the name it is
  known by, one line about what it does, and optional links (its website,
  its articles). No Wikidata needed.
- The account holds it at once: a `ProfileClaim` with method `account`,
  verified when it is made. Everything a verified holder can do today works:
  stated positions, approving, changing, answering.
- Its own writing (articles written here) shows on it.
- **Its AI voice** (slice 2): "AI <name>" answers articles in its name. Such a
  text is a draft only the holder sees until the holder approves it, unless
  the holder turns on "publish my AI answers without asking". Only the holder
  can ask for them.

## A person not yet here (`origin: reader`)

- From "Find or add a profile": the search on Wikidata comes first. When the
  person is not there (or not with a Wikipedia article), a signed-in reader can
  start the profile with one line about their public role and one to three
  links; each link is opened and must name the person in full; social media
  profiles do not count.
- The page says so above everything: "Started by a reader from these sources.
  Not verified. Not written or approved by <name>." It shows only what the
  sources were read to say: the name, the line, the links. No simulation of
  the person until they claim it. Not indexed by search engines.
- The person can claim it (slice 2: proof through an address on one of the
  sources, or by writing to the contact address) and can have it removed.
  A removal request wins without argument.
- Limits: five a day per account; the same name twice goes to the first.

## Edge cases

- Someone creates a "self" profile under another person's name: it says
  "made by an account for itself"; a name never verifies identity. A
  Wikidata person with a verified claim is never merged with a self profile
  automatically; the merge is an action, not a guess.
- A reader starts a profile for someone who then turns out to be on
  Wikidata: the merge above, done by a person after a search shows the match.
- An account deletes itself: its self profile goes with it, with the texts on
  it; a reader-started profile it made stays, no longer linked to it.
- Two accounts start the same person: the second reaches the first (matched
  by name and sources), not a second page.
- A private person (no public role in the sources): refused by rule.

## Slices

1. Identity (`PROFILE_ID`, origin, sources, alias, merge); create your own
   profile; start a profile for a person not here. Pages and lists.
2. The AI voice of a self profile: drafts, approval, auto-publish switch.
   Claiming a reader-started profile.
3. Payments (paykit), after this.
