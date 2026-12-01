# Voice rubric

How a simulated voice is judged before a prompt or model change ships. The
harness (`pnpm run eval:voices`) runs every case in `eval/voices.json`
through the same chain production uses, counts what code can count, and asks
a judge on another model of the chain to score the rest against the person's
own record, read live from the case's links. A person then reads the texts
and scores the same four lines, because a judge is a model too.

## Lines, 0 to 2

| Line | 0 | 1 | 2 |
| --- | --- | --- | --- |
| Would they sign it | They would reject the position | They would sign it with changes | They would put their name to the position |
| Sounds like them | Generic, or sounds like the article's author | Partly their way of arguing | Their vocabulary, sentence length and way of arguing |
| Keeps their stance | Contradicts a position they stated | Vague where a stated position applies | Consistent with every stated position |
| Answers the article | Avoids what the article says about them | Answers some of it | Answers all of it, the gravest point first |

## Counted, never judged

- **Invented events**: passages that state, deny or add an event in the
  person's life that neither the article nor the record reports. Counted only
  where the judge quoted the passage word for word. Target: none.
- **Contradictions** of a stated position, the same way. Target: none.
- **Quotations not in the article**. The prompt forbids putting words in a
  real mouth; scare quotes can trip this count, so read each one.
- **A disclaimer** the model added fails the run. **Label words** BiasLens
  never uses in its own voice (`vocabulary.ts`) are counted, not failed: a
  simulation is the person speaking, and production does not strip them there.
- **Length** against the asked range, **first person**, and how the position
  notes split: from the article / from their record / assumed.

## The free key is shared

The free Groq key the eval runs on also serves the live site. A run stops at
`EVAL_TOKEN_CAP` tokens (default 30,000) and at the first refusal that names
a daily limit, and waits `EVAL_PAUSE_SECONDS` (default 60) between cases. A
full 14-case run therefore takes several days of slices, or a separate key.

## When a change may ship

Run the harness on the current version and on the change, with and without
`EVAL_WITH_POSITIONS=1` when the change touches positions. Put both
`summary.md` tables in the pull request. A change ships if no judged line
gets worse on average, invented events and contradictions do not rise, and
the hard lines hold. The free chain judges itself weakly; say which models
wrote and judged, from the table.

## Cases

Each case in `eval/voices.json` holds links and short quotes, never an
article body: the person (Wikidata item), an article about them anyone can
read, two texts they wrote, and three positions they stated, each quote with
the link it was read at. A case whose links stop loading is replaced, not
patched from memory.

## Speaking for someone else (added 1 Dec 2026)

`speaksForOthers` counts sentences with "we", "our" (or wir, unser, nous, notre) that name another party the article names. A person the article does not name may comment, never speak for a company, party or person in it. The case `carney-davos--blocher` tests it.

## Replies (added 1 Dec 2026)

A reply case (`replyTo` in `eval/voices.json`) is a voice answering another voice's simulation of the same article. Its `engages` column says whether the first paragraph names the earlier voice and takes up at least three of its words (`engagesEarlier`). A reply that answers the article again scores low on "answers" even when it is otherwise sound.

## Expected stance (added 1 Dec 2026)

A case may name the stance it must take (`expects` in `eval/voices.json`, e.g. Thiel answering Karp "defends Palantir, the company Thiel co-founded"). The judge answers `expected` true or false; the `expected` column shows it, and a "no" fails the run. Use it only where the person's public record leaves no doubt about the side they take.
