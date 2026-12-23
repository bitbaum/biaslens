/**
 * A first-person account: what happened to the writer, in four blocks.
 *
 *   happened   what happened, in the writer's own words;
 *   known      what the writer knows and what they were told, item by item,
 *              each labelled: their own claim, a document, or hearsay;
 *   documents  photographs of papers (redacted in the browser before upload)
 *              and links, each with a caption;
 *   asking     what the writer is asking for.
 *
 * It is stored as an ordinary written article: the blocks become Markdown
 * under four headings, so nothing new is kept in the database and every
 * reader, feed and check that reads an article reads this one. `parseAccount`
 * reads the headings back in any language, so a saved draft opens in the
 * guided form again.
 */

export const ITEM_KINDS = ['claim', 'document', 'hearsay'] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const BLOCKS = ['happened', 'known', 'documents', 'asking'] as const;
export type Block = (typeof BLOCKS)[number];

export interface KnownItem {
  kind: ItemKind;
  text: string;
}

export interface DocumentItem {
  caption: string;
  /** A redacted picture already uploaded (its public address), or null. */
  image: string | null;
  /** A link to a source, or null. */
  link: string | null;
}

export interface FirstPersonAccount {
  title: string;
  happened: string;
  known: KnownItem[];
  documents: DocumentItem[];
  asking: string;
}

export const EMPTY_ACCOUNT: FirstPersonAccount = {
  title: '',
  happened: '',
  known: [],
  documents: [],
  asking: '',
};

/** Documents and sources hold at most this many entries. */
export const MAX_DOCUMENTS = 20;

/**
 * The account with a redacted picture added to "Documents and sources", as
 * "Black out and add" hands it over: the uploaded copy's address and its
 * caption. Unchanged when the list is full or nothing was uploaded.
 */
export function withRedactedDocument(
  account: FirstPersonAccount,
  doc: { caption: string; image: string },
): FirstPersonAccount {
  const caption = doc.caption.trim();
  const image = doc.image.trim();
  if (!image || account.documents.length >= MAX_DOCUMENTS) return account;
  return { ...account, documents: [...account.documents, { caption, image, link: null }] };
}

/** The words the Markdown is written with: one set per language. */
export interface AccountLabels {
  happened: string;
  known: string;
  documents: string;
  asking: string;
  kinds: Record<ItemKind, string>;
}

const oneLine = (text: string) => text.replace(/\s*\n\s*/g, ' ').trim();
const bracketSafe = (text: string) => oneLine(text).replace(/[[\]]/g, ' ').trim();

/** The four blocks as the article's Markdown. Empty blocks are left out. */
export function composeAccount(account: FirstPersonAccount, labels: AccountLabels): string {
  const parts: string[] = [];
  if (account.happened.trim()) parts.push(`## ${labels.happened}\n\n${account.happened.trim()}`);
  const known = account.known.filter((item) => item.text.trim());
  if (known.length) {
    parts.push(
      `## ${labels.known}\n\n` +
        known.map((item) => `- **${labels.kinds[item.kind]}:** ${oneLine(item.text)}`).join('\n'),
    );
  }
  const documents = account.documents.filter(
    (doc) => doc.caption.trim() || doc.image || doc.link?.trim(),
  );
  if (documents.length) {
    const lines = documents.map((doc) => {
      const caption = bracketSafe(doc.caption);
      if (doc.image) return `![${caption}](${doc.image})\n\n*${caption}*`;
      const link = doc.link?.trim() ?? '';
      if (/^https?:\/\/\S+$/i.test(link)) return `- [${caption || link}](${link})`;
      return `- ${oneLine(doc.caption)}`;
    });
    parts.push(`## ${labels.documents}\n\n${lines.join('\n\n')}`);
  }
  if (account.asking.trim()) parts.push(`## ${labels.asking}\n\n${account.asking.trim()}`);
  return parts.join('\n\n');
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Read an article's Markdown back into the four blocks, recognising the
 * headings and labels of any of the given languages. Null when the text is
 * not a first-person account (no heading of ours in it).
 */
export function parseAccount(
  title: string,
  body: string,
  labelSets: AccountLabels[],
): FirstPersonAccount | null {
  const blockOf = (heading: string): Block | null => {
    for (const labels of labelSets)
      for (const block of BLOCKS) if (same(labels[block], heading)) return block;
    return null;
  };
  const kindOf = (label: string): ItemKind | null => {
    for (const labels of labelSets)
      for (const kind of ITEM_KINDS) if (same(labels.kinds[kind], label)) return kind;
    return null;
  };

  const sections = new Map<Block, string[]>();
  let current: Block | null = null;
  let found = false;
  for (const line of body.split('\n')) {
    const heading = /^##\s+(.+?)\s*$/.exec(line);
    const block = heading ? blockOf(heading[1]) : null;
    if (block) {
      current = block;
      found = true;
      sections.set(block, []);
      continue;
    }
    if (current) sections.get(current)!.push(line);
  }
  if (!found) return null;

  const text = (block: Block) => (sections.get(block) ?? []).join('\n').trim();

  const known: KnownItem[] = [];
  for (const line of sections.get('known') ?? []) {
    const item = /^-\s+\*\*(.+?):\*\*\s*(.*)$/.exec(line.trim());
    if (!item) continue;
    known.push({ kind: kindOf(item[1]) ?? 'claim', text: item[2].trim() });
  }

  const documents: DocumentItem[] = [];
  const docLines = (sections.get('documents') ?? []).map((l) => l.trim()).filter(Boolean);
  for (let i = 0; i < docLines.length; i++) {
    const line = docLines[i];
    const image = /^!\[(.*?)\]\((\S+?)\)$/.exec(line);
    if (image) {
      documents.push({ caption: image[1], image: image[2], link: null });
      // The caption repeated in italics under the picture.
      if (docLines[i + 1] === `*${image[1]}*`) i++;
      continue;
    }
    const link = /^-\s+\[(.*?)\]\((\S+?)\)$/.exec(line);
    if (link) {
      documents.push({ caption: link[1] === link[2] ? '' : link[1], image: null, link: link[2] });
      continue;
    }
    const plain = /^-\s+(.+)$/.exec(line);
    if (plain) documents.push({ caption: plain[1], image: null, link: null });
  }

  return { title, happened: text('happened'), known, documents, asking: text('asking') };
}

/** The text of every block, in reading order, for the pre-publish check. */
export function accountSegments(
  account: FirstPersonAccount,
): { block: Block | 'title'; text: string }[] {
  return [
    { block: 'title' as const, text: account.title },
    { block: 'happened' as const, text: account.happened },
    ...account.known.map((item) => ({ block: 'known' as const, text: item.text })),
    ...account.documents.map((doc) => ({ block: 'documents' as const, text: doc.caption })),
    { block: 'asking' as const, text: account.asking },
  ].filter((segment) => segment.text.trim());
}

/**
 * The account in a saved article, only when the guided form would write the
 * same Markdown back in one of the languages: an article edited elsewhere,
 * or one that merely has a heading like ours, stays in the ordinary editor
 * and loses nothing.
 */
export function readSavedAccount(
  title: string,
  body: string,
  labelSets: AccountLabels[],
): FirstPersonAccount | null {
  const account = parseAccount(title, body, labelSets);
  if (!account) return null;
  return labelSets.some((labels) => composeAccount(account, labels) === body.trim())
    ? account
    : null;
}
