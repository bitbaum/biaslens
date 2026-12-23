/**
 * Fixture source files for tests. Invented copy; not a real article.
 */
export const FIXTURE_SERIES = 'river-notes';

export const FIXTURE_ARTICLE_A = `---
title: Why the river rose
date: 2026-03-01
summary: A short fixture about a flooded street, written only for tests.
author: Test Desk
tags: [rivers, fixture]
series: ${FIXTURE_SERIES}
series_title: River notes
series_order: 1
canonical_url: https://orangecat.ch/blog/why-the-river-rose
crosspost: [orangecat]
published: true
---

The river rose overnight. Nobody had cleared the drains.

\`\`\`deep Under the hood: how the gauge is read
The fixture gauge reports centimetres. A reading above 80 is marked high.
\`\`\`

The street stayed wet until noon.

![A wet street](https://example.org/street.jpg "After the rain")

\`\`\`chart
kind: bar
title: Gauge readings
A,10
B,20
\`\`\`
`;

export const FIXTURE_ARTICLE_B = `---
title: Who cleared the drains
date: 2026-03-08
summary: The second fixture in the same series.
author: Test Desk
series: ${FIXTURE_SERIES}
series_order: 2
canonical_url: https://example.org/notes/drains
crosspost: [https://orangecat.ch/blog/who-cleared-the-drains]
published: true
---

A neighbour brought a shovel. The second piece follows the first.

\`\`\`hood Under the hood: the shovel rota
Two names, one Saturday, no budget.
\`\`\`
`;

export const FIXTURE_UNPUBLISHED = `---
title: A draft that must stay unpublished
date: 2026-03-09
published: false
---

This fixture is a draft.
`;

/** Keys as the real source files write them. Invented copy. */
export const FIXTURE_SOURCE_KEYS = `---
title: "Why the river rose"
byline: "Cato"
date: "2026-03-01"
series: "Open Builder Stack"
topic_tags: ["economics", "compute"]
canonical_url: "https://orangecat.ch/blog/why-the-river-rose"
crosspost: ["orangecat", "biaslens"]
---

The river rose overnight.

<details>
<summary>Under the hood: how the gauge is read</summary>

The fixture gauge reports centimetres.

</details>
`;

export const FIXTURE_PLACEHOLDER_CANONICAL = `---
title: "A piece with no live canonical yet"
byline: "Cato"
date: "2026-03-02"
canonical_url: "https://..."
crosspost: ["orangecat"]
---

Body of the fixture.
`;
