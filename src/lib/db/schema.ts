// BiasLens core data model — Milestone 1.
// The ubiquitous language from the spec, as the single source of truth for types.
// Principle: separate facts (Claim/Evidence) from interpretation (Narrative/Frame);
// every score is explainable (carries its inputs), reproducible, and challengeable.
//
// PARITY NOTE — this schema describes the tables Prisma's initial migration
// (`20260714233936_init`) already created. Every table, column, index, and FK
// name below matches that migration byte-for-byte ("Outlet", "outletId",
// "Article_outletId_idx", "Article_outletId_fkey", …), so Drizzle's fresh-DB
// migration produces the same physical schema and an existing DB needs only a
// baseline mark, never a structural change. Ids are cuids minted client-side
// (Prisma `@default(cuid())` was also client-side — the columns carry no DB
// default), and `EditorialDna.updatedAt` is likewise set by the client, exactly
// as Prisma's `@updatedAt` was.

import { createManagerTables } from '@bitbaum/accountkit/auth/schema';
import { createId } from '@paralleldrive/cuid2';
import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/** Client-minted cuid primary key — mirrors Prisma's `@id @default(cuid())`. */
const id = () =>
  text('id')
    .primaryKey()
    .$defaultFn(() => createId());

/** `TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP` — mirrors `@default(now())`. */
const createdAt = () =>
  timestamp('createdAt', { precision: 3, mode: 'date' }).notNull().defaultNow();

/// A news outlet — the publisher whose editorial DNA we characterize over time.
export const outlets = pgTable(
  'Outlet',
  {
    id: id(),
    name: text('name').notNull(),
    country: text('country'),
    ownership: text('ownership'),
    funding: text('funding'),
    isPublic: boolean('isPublic').notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [uniqueIndex('Outlet_name_key').on(table.name)],
);

/// A single published article — the unit of analysis.
export const articles = pgTable(
  'Article',
  {
    id: id(),
    outletId: text('outletId').notNull(),
    headline: text('headline').notNull(),
    author: text('author'),
    section: text('section'),
    url: text('url').notNull(),
    body: text('body').notNull(),
    publishedAt: timestamp('publishedAt', { precision: 3, mode: 'date' }),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('Article_url_key').on(table.url),
    index('Article_outletId_idx').on(table.outletId),
    foreignKey({
      columns: [table.outletId],
      foreignColumns: [outlets.id],
      name: 'Article_outletId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

/// A checkable factual assertion extracted from an article. Facts, not framing.
export const claims = pgTable(
  'Claim',
  {
    id: id(),
    articleId: text('articleId').notNull(),
    text: text('text').notNull(),
    speaker: text('speaker'),
    /** pending | supported | contradicted | unverifiable — SSOT in `config/verification.ts`. */
    verificationStatus: text('verificationStatus').notNull().default('pending'),
    /** 0..1 — model confidence in the verification, always recorded (explainability). */
    confidence: doublePrecision('confidence'),
    createdAt: createdAt(),
  },
  (table) => [
    index('Claim_articleId_idx').on(table.articleId),
    foreignKey({
      columns: [table.articleId],
      foreignColumns: [articles.id],
      name: 'Claim_articleId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

/// A piece of evidence for or against a claim — the substrate of every score.
export const evidence = pgTable(
  'Evidence',
  {
    id: id(),
    claimId: text('claimId').notNull(),
    /** supports | contradicts — SSOT in `config/verification.ts`. */
    stance: text('stance').notNull(),
    source: text('source').notNull(),
    excerpt: text('excerpt'),
    url: text('url'),
    createdAt: createdAt(),
  },
  (table) => [
    index('Evidence_claimId_idx').on(table.claimId),
    foreignKey({
      columns: [table.claimId],
      foreignColumns: [claims.id],
      name: 'Evidence_claimId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

/// An interpretation/framing of an event — kept separate from Claims (facts).
/// Competing narratives coexist by design.
export const narratives = pgTable(
  'Narrative',
  {
    id: id(),
    articleId: text('articleId').notNull(),
    frame: text('frame').notNull(),
    summary: text('summary'),
    createdAt: createdAt(),
  },
  (table) => [
    index('Narrative_articleId_idx').on(table.articleId),
    foreignKey({
      columns: [table.articleId],
      foreignColumns: [articles.id],
      name: 'Narrative_articleId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

/// An outlet's characterized editorial leaning across dimensions, tracked over time.
export const editorialDna = pgTable(
  'EditorialDna',
  {
    id: id(),
    outletId: text('outletId').notNull(),
    /** dimension -> score (-1..1); explainable, recomputed from evidence. */
    dimensions: jsonb('dimensions').notNull(),
    updatedAt: timestamp('updatedAt', { precision: 3, mode: 'date' })
      .notNull()
      .$defaultFn(() => new Date())
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex('EditorialDna_outletId_key').on(table.outletId),
    foreignKey({
      columns: [table.outletId],
      foreignColumns: [outlets.id],
      name: 'EditorialDna_outletId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

/// A point-in-time capture of an outlet's homepage — for placement/visibility analysis.
export const homepageSnapshots = pgTable(
  'HomepageSnapshot',
  {
    id: id(),
    outletId: text('outletId').notNull(),
    capturedAt: timestamp('capturedAt', { precision: 3, mode: 'date' }).notNull().defaultNow(),
    /** ordered list of {articleUrl, position, headline} as captured. */
    items: jsonb('items').notNull(),
  },
  (table) => [
    index('HomepageSnapshot_outletId_capturedAt_idx').on(table.outletId, table.capturedAt),
    foreignKey({
      columns: [table.outletId],
      foreignColumns: [outlets.id],
      name: 'HomepageSnapshot_outletId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

// ————— Relations (for `db.query.*` relational reads; mirror Prisma's relation fields) —————

export const outletsRelations = relations(outlets, ({ many, one }) => ({
  articles: many(articles),
  homepageSnapshots: many(homepageSnapshots),
  editorialDna: one(editorialDna),
}));

export const articlesRelations = relations(articles, ({ one, many }) => ({
  outlet: one(outlets, { fields: [articles.outletId], references: [outlets.id] }),
  claims: many(claims),
  narratives: many(narratives),
}));

export const claimsRelations = relations(claims, ({ one, many }) => ({
  article: one(articles, { fields: [claims.articleId], references: [articles.id] }),
  evidence: many(evidence),
}));

export const evidenceRelations = relations(evidence, ({ one }) => ({
  claim: one(claims, { fields: [evidence.claimId], references: [claims.id] }),
}));

export const narrativesRelations = relations(narratives, ({ one }) => ({
  article: one(articles, { fields: [narratives.articleId], references: [articles.id] }),
}));

export const editorialDnaRelations = relations(editorialDna, ({ one }) => ({
  outlet: one(outlets, { fields: [editorialDna.outletId], references: [outlets.id] }),
}));

export const homepageSnapshotsRelations = relations(homepageSnapshots, ({ one }) => ({
  outlet: one(outlets, { fields: [homepageSnapshots.outletId], references: [outlets.id] }),
}));

/// A finished article report, saved so it has a link and is not paid for twice.
/// Stores the report and its located passages, never the full article text:
/// a public page may quote, not republish. The cache key is the exact text the
/// model saw plus the prompt version and report language.
export const savedReports = pgTable(
  'SavedReport',
  {
    id: text('id').primaryKey(),
    textSha256: text('textSha256').notNull(),
    promptVersion: text('promptVersion').notNull(),
    language: text('language').notNull(),
    url: text('url'),
    title: text('title').notNull(),
    /** public | unlisted — SSOT in `lib/reports/store.ts`. */
    visibility: text('visibility').notNull(),
    /** The report without `sourceText` (ReportResult with sourceText null). */
    result: jsonb('result').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('SavedReport_text_prompt_language_key').on(
      table.textSha256,
      table.promptVersion,
      table.language,
    ),
  ],
);

/// A reply: one reader's choice of findings and sections from a report, sent
/// to one person for one occasion. Every format (line, brief, card, page) is
/// rendered from this row, so the short and long versions cannot disagree.
export const replies = pgTable(
  'Reply',
  {
    id: text('id').primaryKey(),
    reportId: text('reportId').notNull(),
    parentReplyId: text('parentReplyId'),
    occasion: text('occasion').notNull(),
    length: text('length').notNull(),
    blocks: jsonb('blocks').notNull(),
    senderName: text('senderName'),
    note: text('note'),
    /** A rewrite sent with the reply (the studio's "send this"), or null. */
    rewriteId: text('rewriteId'),
    createdAt: createdAt(),
  },
  (table) => [
    index('Reply_reportId_idx').on(table.reportId),
    foreignKey({
      columns: [table.reportId],
      foreignColumns: [savedReports.id],
      name: 'Reply_reportId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

/// A text from the rewrite studio: the article retold in another voice, or a
/// response to it. `label` is written by code and says who wrote it (AI) and,
/// for a simulated outlet or person, that they did not.
export const rewrites = pgTable(
  'Rewrite',
  {
    id: text('id').primaryKey(),
    reportId: text('reportId').notNull(),
    form: text('form').notNull(),
    voice: jsonb('voice').notNull(),
    length: text('length').notNull(),
    title: text('title').notNull(),
    text: text('text').notNull(),
    label: text('label').notNull(),
    simulated: boolean('simulated').notNull(),
    factDiff: jsonb('factDiff'),
    /** RewriteEvidence: findings it could cite from an investigation, and what the original omitted. */
    evidence: jsonb('evidence'),
    /** VoiceNotes: why a simulated person's text says what it says, and who else could answer. */
    voiceNotes: jsonb('voiceNotes'),
    /** The rewrite this one corrects (a reader said a passage was not the person's view), or null. */
    revisesId: text('revisesId'),
    /**
     * The signed-in reader who asked for this text or brought it (accountkit
     * user id; no FK, the account tables are the package's). Null: not signed in.
     * A simulation is written in someone's voice by somebody: this is who.
     */
    authorId: text('authorId'),
    /**
     * The verified `ProfileClaim` under which the profile's holder approved,
     * changed or wrote this text. Null: the holder had no part in it. Kept so a
     * claim found to be wrong can be undone everywhere it was used.
     */
    claimId: text('claimId'),
    /** When the profile's holder approved this simulation; null: not approved. */
    approvedAt: timestamp('approvedAt', { precision: 3, mode: 'date' }),
    /** Taken down (an own answer under a claim found to be wrong). Never listed again. */
    withdrawnAt: timestamp('withdrawnAt', { precision: 3, mode: 'date' }),
    /** The simulation this one answers, on the same reading: the argument as a thread. Null: it answers the article. */
    inReplyToId: text('inReplyToId'),
    /** A draft only the profile's holder sees until they approve it (the AI voice of an own profile). */
    held: boolean('held').notNull().default(false),
    modelId: text('modelId'),
    promptVersion: text('promptVersion').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('Rewrite_reportId_idx').on(table.reportId),
    index('Rewrite_authorId_idx').on(table.authorId),
    index('Rewrite_inReplyToId_idx').on(table.inReplyToId),
    foreignKey({
      columns: [table.inReplyToId],
      foreignColumns: [table.id],
      name: 'Rewrite_inReplyToId_fkey',
    })
      .onDelete('set null')
      .onUpdate('cascade'),
    foreignKey({
      columns: [table.reportId],
      foreignColumns: [savedReports.id],
      name: 'Rewrite_reportId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

// ————— Row types, derived from the schema (never defined separately — SSOT) —————

export type Outlet = typeof outlets.$inferSelect;
export type Article = typeof articles.$inferSelect;
export type Claim = typeof claims.$inferSelect;
export type Evidence = typeof evidence.$inferSelect;
export type Narrative = typeof narratives.$inferSelect;
export type EditorialDna = typeof editorialDna.$inferSelect;
export type HomepageSnapshot = typeof homepageSnapshots.$inferSelect;
export type SavedReportRow = typeof savedReports.$inferSelect;
export type ReplyRow = typeof replies.$inferSelect;
export type RewriteRow = typeof rewrites.$inferSelect;

// Shared account schema owns credentials, sessions, passkeys and second factors.
export * from '@bitbaum/accountkit/auth/schema';

/**
 * The back office (/manage): open and used invitations to run BiasLens, and the
 * history of who was let in or removed. By account id, with no foreign key: the
 * history outlives the account it names.
 */
export const { adminInvites, adminEvents } = createManagerTables();

/// A multi-source investigation: an article, the studies linked to its claims
/// and the reader's notes. Anyone with the link can read it; only the holder
/// of the edit token (kept in their browser, stored here as a SHA-256) can
/// change it. `revision` guards against two tabs overwriting each other.
export const investigations = pgTable('Investigation', {
  id: text('id').primaryKey(),
  editTokenSha256: text('editTokenSha256').notNull(),
  title: text('title').notNull(),
  /** `Investigation` from `lib/domain/investigation.ts`, validated on write. */
  data: jsonb('data').notNull(),
  revision: integer('revision').notNull().default(1),
  createdAt: createdAt(),
  updatedAt: timestamp('updatedAt', { precision: 3, mode: 'date' }).notNull().defaultNow(),
});

export type InvestigationRow = typeof investigations.$inferSelect;

/// An AI-generated image made for an investigation. Bytes are stored as
/// base64 so no blob store is needed; the investigation's `images` entry
/// points here and is always labelled as AI-generated.
export const generatedImages = pgTable('GeneratedImage', {
  id: text('id').primaryKey(),
  investigationId: text('investigationId').notNull(),
  mimeType: text('mimeType').notNull(),
  dataBase64: text('dataBase64').notNull(),
  prompt: text('prompt').notNull(),
  createdAt: createdAt(),
});

/// An article a signed-in person wrote here, from scratch or in response to a
/// headline or to another written article. Public once published; the
/// author alone can change or delete it. The body is markdown rendered through
/// bip-kit's typed blocks, so no HTML ever passes through.
export const writtenArticles = pgTable(
  'WrittenArticle',
  {
    id: text('id').primaryKey(),
    /** accountkit user id (no FK: the account tables are the package's). */
    authorId: text('authorId').notNull(),
    title: text('title').notNull(),
    body: text('body').notNull(),
    /** First sentences of the body, for lists and previews. */
    excerpt: text('excerpt').notNull(),
    /** draft | published — SSOT in `lib/writing/store.ts`. */
    status: text('status').notNull(),
    /** The written article this one answers, or null. */
    respondToId: text('respondToId'),
    /** The headline (from the wire or elsewhere) the piece is about, or null. */
    sourceUrl: text('sourceUrl'),
    sourceTitle: text('sourceTitle'),
    /** The saved examination of this text, once the author ran one. */
    reportId: text('reportId'),
    /** The author's chosen "what can I do now" endings (lib/actions/model.ts), or null. */
    actions: jsonb('actions'),
    /** Series slug from the shared source file (`series` / `topic`), or null. */
    seriesSlug: text('seriesSlug'),
    seriesTitle: text('seriesTitle'),
    seriesOrder: integer('seriesOrder'),
    /** Canonical URL from frontmatter `canonical_url`, or null. */
    canonicalUrl: text('canonicalUrl'),
    /** Cross-post targets from frontmatter `crosspost`, or null. */
    crosspost: jsonb('crosspost'),
    createdAt: createdAt(),
    updatedAt: timestamp('updatedAt', { precision: 3, mode: 'date' }).notNull().defaultNow(),
    publishedAt: timestamp('publishedAt', { precision: 3, mode: 'date' }),
  },
  (table) => [
    index('WrittenArticle_authorId_idx').on(table.authorId),
    index('WrittenArticle_respondToId_idx').on(table.respondToId),
    index('WrittenArticle_status_publishedAt_idx').on(table.status, table.publishedAt),
    index('WrittenArticle_seriesSlug_idx').on(table.seriesSlug),
  ],
);

export type WrittenArticleRow = typeof writtenArticles.$inferSelect;

/// A writer's public page (`/author/<handle>`, behind FEATURE_AUTHOR_PROFILE):
/// the name they publish under, a line about them, an optional portrait and
/// links. One per account, made by the account itself; not a Wikidata
/// profile (`Profile`), because a citizen author is not a public record.
/// Never holds an email or a legal name.
export const authorProfiles = pgTable(
  'AuthorProfile',
  {
    /** accountkit user id (no FK: the account tables are the package's). Deleted with the account. */
    accountId: text('accountId').primaryKey(),
    /** Lowercase address part, unique: SSOT for its shape in `lib/authors/profile.ts`. */
    handle: text('handle').notNull(),
    /** The public name every byline shows. */
    displayName: text('displayName').notNull(),
    /** One line about the writer. */
    bio: text('bio').notNull().default(''),
    /** An uploaded picture's address, or null for the initial mark. */
    portrait: text('portrait'),
    /** [{ label, url }], at most four https links. */
    links: jsonb('links').notNull().default([]),
    createdAt: createdAt(),
    updatedAt: timestamp('updatedAt', { precision: 3, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('AuthorProfile_handle_key').on(table.handle)],
);

export type AuthorProfileRow = typeof authorProfiles.$inferSelect;

/// A comment under a written article: one signed-in person's short say.
/// Public with the article; the author may delete their own. Not a
/// participation-gated thread (threadkit's model), because everyone can read
/// a public article's comments — the article page is the room.
export const comments = pgTable(
  'Comment',
  {
    id: text('id').primaryKey(),
    articleId: text('articleId').notNull(),
    authorId: text('authorId').notNull(),
    body: text('body').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('Comment_articleId_createdAt_idx').on(table.articleId, table.createdAt),
    foreignKey({
      columns: [table.articleId],
      foreignColumns: [writtenArticles.id],
      name: 'Comment_articleId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

export type CommentRow = typeof comments.$inferSelect;

/// A person or outlet with a page of its own. Identity is the Wikidata item:
/// a profile exists only for a name that resolved to exactly one public
/// record, so two people never share a page and nobody gets one by guess.
/// `record` and `works` are caches of public sources (each line keeps its
/// source); they are refreshed, never edited by hand.
export const profiles = pgTable(
  'Profile',
  {
    /** The profile's id: a Wikidata item (`Q123`) or a local id (`L` + 12) — `PROFILE_ID` in `lib/entities/store.ts`. */
    qid: text('qid').primaryKey(),
    /** person | outlet | organisation | country */
    kind: text('kind').notNull(),
    label: text('label').notNull(),
    description: text('description'),
    /** `Profile` from `lib/entities/profile.ts` (facts with sources). */
    record: jsonb('record'),
    /** `Works` from `lib/entities/works.ts` (what they published, with sources). */
    works: jsonb('works'),
    fetchedAt: timestamp('fetchedAt', { precision: 3, mode: 'date' }),
    /** wikidata | self (an account made it for itself) | reader (started by a reader from sources) */
    origin: text('origin').notNull().default('wikidata'),
    /** The account that made a `self` or `reader` profile (no FK: the account tables are the package's). */
    createdBy: text('createdBy'),
    /** For `self` and `reader`: [{ url, title, readAt }], what the page may say rests on these. */
    sources: jsonb('sources'),
    /** For an own profile: publish its AI voice's texts without asking the holder first. */
    autoPublish: boolean('autoPublish').notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [
    index('Profile_kind_label_idx').on(table.kind, table.label),
    index('Profile_createdBy_idx').on(table.createdBy),
  ],
);

/// An id a profile had before it was merged into another (a local profile
/// that turned out to have a Wikidata item): old links redirect.
export const profileAliases = pgTable('ProfileAlias', {
  fromId: text('fromId').primaryKey(),
  toId: text('toId').notNull(),
  createdAt: createdAt(),
});

/// What ties a profile to BiasLens's own material: a reading of an article
/// they wrote (`author`) or published (`outlet`), or a labelled AI text
/// written in their voice (`simulated`). The id is the tuple itself, so the
/// same tie is stored once.
export const profileLinks = pgTable(
  'ProfileLink',
  {
    id: text('id').primaryKey(),
    qid: text('qid').notNull(),
    /** author | outlet | simulated — SSOT in `lib/entities/store.ts`. */
    relation: text('relation').notNull(),
    reportId: text('reportId').notNull(),
    rewriteId: text('rewriteId'),
    createdAt: createdAt(),
  },
  (table) => [
    index('ProfileLink_qid_relation_idx').on(table.qid, table.relation, table.createdAt),
    foreignKey({
      columns: [table.qid],
      foreignColumns: [profiles.qid],
      name: 'ProfileLink_qid_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    foreignKey({
      columns: [table.reportId],
      foreignColumns: [savedReports.id],
      name: 'ProfileLink_reportId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    foreignKey({
      columns: [table.rewriteId],
      foreignColumns: [rewrites.id],
      name: 'ProfileLink_rewriteId_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

export type ProfileRow = typeof profiles.$inferSelect;
export type ProfileLinkRow = typeof profileLinks.$inferSelect;

/// An account's claim to be the person or outlet a profile describes. The
/// proof is a code placed where the profile's public record already points
/// (the X account or website on its Wikidata item) and then read back by the
/// server; nothing else verifies a claim. One verified claim per profile.
/// Named `ProfileClaim` because `Claim` is a factual claim in an article.
export const profileClaims = pgTable(
  'ProfileClaim',
  {
    id: text('id').primaryKey(),
    qid: text('qid').notNull(),
    /** accountkit user id (no FK: the account tables are the package's). */
    accountId: text('accountId').notNull(),
    /** pending | verified | revoked — SSOT in `lib/claims/store.ts`. */
    state: text('state').notNull(),
    /** x | website | none (the public record lists no address that can carry a code). */
    method: text('method').notNull(),
    /** The address the public record lists, as it stood when the claim began. */
    address: text('address'),
    /** The Wikidata statement that lists it. */
    addressSource: text('addressSource'),
    /** The code to post or place. Shown only to the claiming account. */
    code: text('code').notNull(),
    /** Where the server read the code: the post or the page. */
    proofUrl: text('proofUrl'),
    /** Why the last check did not verify — SSOT in `lib/claims/proof.ts`. */
    checkNote: text('checkNote'),
    checkedAt: timestamp('checkedAt', { precision: 3, mode: 'date' }),
    verifiedAt: timestamp('verifiedAt', { precision: 3, mode: 'date' }),
    revokedAt: timestamp('revokedAt', { precision: 3, mode: 'date' }),
    /** released (by the owner) | withdrawn (before proof) | address_removed. */
    revokedReason: text('revokedReason'),
    createdAt: createdAt(),
  },
  (table) => [
    index('ProfileClaim_accountId_idx').on(table.accountId, table.createdAt),
    uniqueIndex('ProfileClaim_one_verified_key')
      .on(table.qid)
      .where(sql`${table.state} = 'verified'`),
    uniqueIndex('ProfileClaim_one_open_key')
      .on(table.qid, table.accountId)
      .where(sql`${table.state} = 'pending'`),
    foreignKey({
      columns: [table.qid],
      foreignColumns: [profiles.qid],
      name: 'ProfileClaim_qid_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
  ],
);

/// One thing a profile holds, with where it comes from: `stated` by the
/// verified owner, `cited` from a work with its source, or `changed` by a
/// reader. Only the first two are given to later simulations.
export const positions = pgTable(
  'Position',
  {
    id: text('id').primaryKey(),
    qid: text('qid').notNull(),
    /** stated | cited | changed — SSOT in `lib/claims/positions.ts`. */
    origin: text('origin').notNull(),
    text: text('text').notNull(),
    /** For `cited`: the work that says it. */
    sourceUrl: text('sourceUrl'),
    sourceTitle: text('sourceTitle'),
    /** The account that stated, cited or changed it. */
    authorId: text('authorId'),
    /** For `stated`: the verified claim it was stated under. */
    claimId: text('claimId'),
    /** The simulation it corrects, and the passage in it, when it began there. */
    rewriteId: text('rewriteId'),
    passage: text('passage'),
    withdrawnAt: timestamp('withdrawnAt', { precision: 3, mode: 'date' }),
    createdAt: createdAt(),
  },
  (table) => [
    index('Position_qid_origin_idx').on(table.qid, table.origin, table.createdAt),
    foreignKey({
      columns: [table.qid],
      foreignColumns: [profiles.qid],
      name: 'Position_qid_fkey',
    })
      .onDelete('cascade')
      .onUpdate('cascade'),
    foreignKey({
      columns: [table.rewriteId],
      foreignColumns: [rewrites.id],
      name: 'Position_rewriteId_fkey',
    })
      .onDelete('set null')
      .onUpdate('cascade'),
  ],
);

/// A profile a signed-in reader asked for, with the public sources that show
/// who the person is. Stored, never published by itself: a person with no
/// Wikidata item and no Wikipedia article gets a page only after a human
/// review (see docs/plans/2026-12-01-profiles-and-truth.md, section 5).
export const profileSuggestions = pgTable(
  'ProfileSuggestion',
  {
    id: text('id').primaryKey(),
    /** accountkit user id (no FK: the account tables are the package's). Deleted with the account. */
    accountId: text('accountId').notNull(),
    name: text('name').notNull(),
    /** Who they are, in the suggester's words: one line. */
    about: text('about').notNull(),
    /** [{ url, title, namesPerson, readAt }]: each source as the server read it. */
    sources: jsonb('sources').notNull(),
    /** received | published | declined — SSOT in `lib/entities/suggest.ts`. */
    state: text('state').notNull(),
    createdAt: createdAt(),
    updatedAt: timestamp('updatedAt', { precision: 3, mode: 'date' }).notNull().defaultNow(),
  },
  (table) => [
    index('ProfileSuggestion_accountId_createdAt_idx').on(table.accountId, table.createdAt),
    index('ProfileSuggestion_state_createdAt_idx').on(table.state, table.createdAt),
  ],
);

export type ProfileSuggestionRow = typeof profileSuggestions.$inferSelect;

/// An account follows a profile: its new readings, simulations and own
/// answers appear on the account's desk. Private to the account; no count is
/// shown anywhere.
export const follows = pgTable(
  'Follow',
  {
    id: text('id').primaryKey(),
    /** accountkit user id (no FK: the account tables are the package's). Deleted with the account. */
    accountId: text('accountId').notNull(),
    /** profile — SSOT in `lib/follows/store.ts`; topics may follow. */
    kind: text('kind').notNull(),
    /** For a profile: its Wikidata QID. */
    target: text('target').notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    uniqueIndex('Follow_account_kind_target_key').on(table.accountId, table.kind, table.target),
    index('Follow_kind_target_idx').on(table.kind, table.target),
  ],
);

export type ProfileClaimRow = typeof profileClaims.$inferSelect;
export type PositionRow = typeof positions.$inferSelect;

/// One unit of model work, run by the worker (`lib/jobs/worker.ts`) instead
/// of inside a web request: the request returns at once and the page follows
/// the job. Also the shared record that limits per account are counted from.
export const jobs = pgTable(
  'Job',
  {
    id: text('id').primaryKey(),
    /** rewrite — SSOT in `lib/jobs/store.ts`. */
    kind: text('kind').notNull(),
    /** queued | running | done | failed */
    state: text('state').notNull(),
    /** `account:<id>` when signed in, else `address:<sha256 of the address and the day>`. */
    requester: text('requester').notNull(),
    /** What the job needs, plain data. Never a key or a secret. */
    input: jsonb('input').notNull(),
    /** The finished work, as the request would have answered it. */
    result: jsonb('result'),
    /** { status, message, extra } as the request would have failed. */
    error: jsonb('error'),
    attempts: integer('attempts').notNull().default(0),
    /** Where running work stands, for the page (a reading: reading-source, reading, assessing, checking). */
    stage: text('stage'),
    /** A running job whose worker stopped is taken up again after this. */
    lockedUntil: timestamp('lockedUntil', { precision: 3, mode: 'date' }),
    startedAt: timestamp('startedAt', { precision: 3, mode: 'date' }),
    finishedAt: timestamp('finishedAt', { precision: 3, mode: 'date' }),
    createdAt: createdAt(),
  },
  (table) => [
    index('Job_state_createdAt_idx').on(table.state, table.createdAt),
    index('Job_requester_createdAt_idx').on(table.requester, table.createdAt),
  ],
);

export type JobRow = typeof jobs.$inferSelect;

/// How much BiasLens is used, per day and kind of event, and nothing else: no
/// person, no address, no article. Enough to say "412 articles examined this
/// month" truthfully; not enough to say anything about anyone.
export const usageDays = pgTable(
  'UsageDay',
  {
    /** UTC day, `YYYY-MM-DD`. */
    day: text('day').notNull(),
    /** SSOT in `lib/usage/store.ts`. */
    event: text('event').notNull(),
    count: integer('count').notNull().default(0),
  },
  (table) => [uniqueIndex('UsageDay_day_event_key').on(table.day, table.event)],
);
