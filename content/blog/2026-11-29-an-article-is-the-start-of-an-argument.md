---
title: "An article is the start of an argument"
date: 2026-11-29
summary: Give BiasLens an article and the people it names can now answer, as AI simulations that say what they are, who asked for them, and which of their positions were assumed. What went wrong on the way, and what is not built yet.
tags: [product, voices, building in public]
author: Editorial desk
---

A column in a Swiss magazine called a well-known investor one of the most radical exponents of "techno-fascism". We asked BiasLens how he might answer. The first answer, signed with his name and marked as a simulation, called for an investigation of his own company.

That was the day's first lesson: a simulation that takes the article's side against the person it speaks for teaches a reader nothing about the other side. This post is what we changed in one day, what is live, and what is not.

```stats
10 | changes shipped on 29 November
6 | profiles live, created by examining and answering articles
4 | simulated answers on one profile, each naming how it was made
1 | pasted answer the check wrongly refused before we fixed it
```

## What you can do today

| You | What happens | State |
| --- | --- | --- |
| Paste a link on the home page | A reading: who speaks, what each claim rests on, what is missing | Live |
| Ask how a person the article names would answer | A simulation in their voice, labelled above and below | Live |
| Tap a marked passage | Where that position comes from: the article, their record, or an assumption, and why | Live |
| Say "not their view" | The text is written again around your correction, and says a reader changed it | Live |
| Bring an answer from the AI app you already pay for, or write one | It is formatted, checked, and published under a label that says it was written elsewhere | Live |
| Open the person's profile | Their public record and own work with sources, and AI text in their voice kept apart | Live |
| Share it | One tap, with a preview image that carries the label | Live |
| Claim your own profile and correct your AI | | Built, not live |
| Have your AI answer many articles, with your approval | | Planned |

## Four rules a simulation cannot break

1. **It says what it is.** The label is written by code, never by a model or a person: "Simulation · not written or approved by …". It sits above the text, below it, in the share text and on the preview image.
2. **It says who made it.** A simulation is written in someone's voice by somebody. If you are signed in, your name is on it.
3. **It may go beyond what the person has said, and marks where it does.** Holding a simulation to someone's public statements makes it sound like nobody. So it may take the position that follows from their thinking, and every such position is marked as assumed, with the reason one tap away.
4. **An event is not a position.** It may assume an opinion. It never confirms, denies or adds an event in someone's life.

> [!NOTE] Voices from history
> We first limited suggestions to living people, because a list titled "who could answer" should not offer someone who died in 1975. That was the wrong call for the product: a thought experiment in which a philosopher answers today's column is exactly what this is for. Voices from history are back, with a label that says when the person died and that they wrote none of it.

## What went wrong, in order

- **The simulation argued against its own subject.** Fixed by a second pass that asks one question: would this person sign it? If not, the text is written again with the reasons.
- **Small free models do not sound like anyone.** Two runs on the same article were written by two different free models and read like a press office. The same task on a strong model reads like the person. A reader can now use their own model key, or take our prompt to the AI app they already pay for and bring the answer back. A capped paid model for everyone is built and switched off.
- **The check refused a correct text.** It called a friendship "an invented event" although the article itself reports it, and gave no reason. The check now has to read the article first, and a refusal must quote the passage and say what is wrong.
- **The marking is weak on small models.** On one text it marked every position as "from the article" when several were assumptions. This is not fixed. It needs a stronger model for the judging steps, and a test set so that we measure the voice instead of eyeballing it.

## What we do not know

- Whether a person named in a simulation will come and look, and whether they will claim their profile. Everything after this depends on it, and we have not measured it.
- Whether a labelled text in a real person's voice is acceptable to that person. Labels are what the product does; whether that is enough is a question for a lawyer, not for us.
- How much it is used. Counting started today, without tracking anyone: one number per day and kind of action, public on the Numbers page.

## Next

Claiming a profile with proof, so the real person can approve, correct by voice, and publish their own answer. Then voices answering each other on one page.

The code, the method, the roadmap and the numbers are public. If something here is wrong about you, the "Is something wrong here?" link on every profile reaches us.
