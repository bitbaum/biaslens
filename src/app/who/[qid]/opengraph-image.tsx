import { publicOrigin } from '@/lib/config/origin';
import { db } from '@/lib/db/client';
import { getProfile, profileMaterial, PROFILE_ID } from '@/lib/entities/store';
import { CARD_FORMATS, renderCard } from '@/lib/replies/card';
import { BRAND } from '@/lib/config/brand';

export const alt = `A ${BRAND.name} profile: public record, own work, and labelled AI text kept apart`;
export const size = CARD_FORMATS.og;
export const contentType = 'image/png';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function Image({ params }: { params: Promise<{ qid: string }> }) {
  const { qid } = await params;
  const origin = await publicOrigin();
  const profile =
    process.env.DATABASE_URL && PROFILE_ID.test(qid) ? await getProfile(db, qid) : null;
  if (!profile) {
    return renderCard(
      {
        kicker: '',
        title: `${BRAND.name}`,
        source: null,
        finding: 'Who is speaking: public record, own work, and labelled AI text kept apart.',
        passage: null,
        more: [],
        note: '',
        url: origin,
      },
      'og',
    );
  }
  const { readings, simulations } = await profileMaterial(db, qid);
  const works = profile.works?.written.length ?? 0;
  const holds = [
    works ? plural(works, 'work with its source', 'works with their sources') : '',
    readings.length ? plural(readings.length, 'article examined', 'articles examined') : '',
    simulations.length
      ? plural(simulations.length, 'labelled AI simulation', 'labelled AI simulations')
      : '',
  ].filter(Boolean);
  return renderCard(
    {
      kicker: 'Who is speaking',
      title: profile.label,
      source: profile.description,
      finding: holds.length ? holds.join(' · ') : 'Public record, with a source on every line.',
      passage: null,
      more: [],
      note: 'Their own work and AI text in their voice are kept apart.',
      url: `${origin}/who/${qid}`,
    },
    'og',
  );
}
