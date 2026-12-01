/**
 * "Who else could answer?": the model proposes names; code decides who is
 * shown and what is said about them. A name stays only if Wikidata shows one
 * public figure with a public voice under it (the same test a simulation must
 * pass), and the line under the name is Wikidata's description with its link,
 * never the model's guess at their role or their side.
 * (Seen live: a founder called a critic of his own company, a journalist
 * called a politician, a government agency offered as a voice.)
 */
import { checkPublicFigure, type PublicFigureCheck } from '@/lib/entities/wikidata';

import type { SuggestedVoice } from './run';

type Check = (name: string, language: string) => Promise<PublicFigureCheck>;

export async function checkedOthers(
  others: SuggestedVoice[],
  language: string,
  check: Check = checkPublicFigure,
): Promise<SuggestedVoice[]> {
  const checked = await Promise.all(
    others.map(async (other): Promise<SuggestedVoice | null> => {
      const found = await check(other.name, language).catch(() => null);
      if (!found?.ok) return null;
      return {
        name: found.label,
        mentioned: other.mentioned,
        historic: found.died !== null,
        why: found.description ?? '',
        qid: found.qid,
        source: found.url,
      };
    }),
  );
  const seen = new Set<string>();
  return checked.filter((other): other is SuggestedVoice => {
    if (!other || seen.has(other.qid!)) return false;
    seen.add(other.qid!);
    return true;
  });
}
