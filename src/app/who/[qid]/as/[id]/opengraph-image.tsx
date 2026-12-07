import { publicOrigin } from '@/lib/config/origin';
import { db } from '@/lib/db/client';
import { getProfile, getSimulation, PROFILE_ID } from '@/lib/entities/store';
import { CARD_FORMATS, renderCard } from '@/lib/replies/card';
import { PUBLIC_ID } from '@/lib/reports/store';
import { BRAND } from '@/lib/config/brand';
import { siteCopy } from '@/lib/config/site-copy';
import { uiLocale } from '@/lib/i18n/ui-locale';

export const alt = `A labelled AI simulation on ${BRAND.name}: how a named person might answer an article`;
export const size = CARD_FORMATS.og;
export const contentType = 'image/png';

/** The opening of the text, cut at the end of a sentence: enough to want the rest. */
function opening(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= 230) return flat;
  const cut = flat.slice(0, 230);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  return end > 80 ? cut.slice(0, end + 1) : cut;
}

export default async function Image({ params }: { params: Promise<{ qid: string; id: string }> }) {
  const { qid, id } = await params;
  const origin = await publicOrigin();
  const ok = process.env.DATABASE_URL && PROFILE_ID.test(qid) && PUBLIC_ID.test(id);
  const [profile, simulation] = ok
    ? await Promise.all([getProfile(db, qid), getSimulation(db, qid, id)])
    : [null, null];
  // A draft has no public picture either.
  if (!profile || !simulation || simulation.held) {
    // The home page's line, in the language the request asks for (English for a crawler that asks for none).
    const home = siteCopy(await uiLocale().catch(() => 'en' as const)).home;
    return renderCard(
      {
        kicker: '',
        title: `${BRAND.name}`,
        source: null,
        finding: `${home.statement} ${home.lead}`,
        passage: null,
        more: [],
        note: '',
        url: origin,
      },
      'og',
    );
  }
  // The label leads: nobody should take the card for the person's own words,
  // unless they are: an answer written by the profile's verified holder.
  const own = !simulation.simulated;
  return renderCard(
    {
      kicker: own
        ? `Written by ${profile.label}`
        : simulation.approvedAt
          ? `AI simulation · approved by ${profile.label}`
          : `AI simulation · not written by ${profile.label}`,
      title: simulation.title || `How ${profile.label} might answer`,
      source: `Answering: ${simulation.reportTitle}`,
      finding: opening(simulation.text),
      passage: null,
      more: [],
      note: simulation.label,
      // The card names the site; the link itself travels with the share.
      url: origin,
    },
    'og',
  );
}
