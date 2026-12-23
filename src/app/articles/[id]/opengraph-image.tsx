import { BRAND } from '@/lib/config/brand';
import { publicOrigin } from '@/lib/config/origin';
import { CARD_FORMATS, renderCard } from '@/lib/replies/card';
import { PUBLIC_ID } from '@/lib/reports/store';
import { loadWrittenArticle } from '@/lib/writing/load';

export const alt = `An article written on ${BRAND.name}`;
export const size = CARD_FORMATS.og;
export const contentType = 'image/png';

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const article = PUBLIC_ID.test(id) ? await loadWrittenArticle(id) : null;
  const origin = await publicOrigin();
  if (!article || article.status !== 'published') {
    return renderCard(
      {
        kicker: '',
        title: BRAND.name,
        source: null,
        finding: BRAND.tagline,
        passage: null,
        more: [],
        note: '',
        url: origin,
      },
      'og',
    );
  }
  return renderCard(
    {
      kicker: article.authorName,
      title: article.title,
      source: BRAND.name,
      finding: article.excerpt,
      passage: null,
      more: [],
      note: '',
      url: `${origin}/articles/${id}`,
    },
    'og',
  );
}
