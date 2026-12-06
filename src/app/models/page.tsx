import type { Metadata } from 'next';
import Link from 'next/link';

import { freeCapacity } from '@/lib/ai/capacity';
import { pagesCopy } from '@/lib/config/pages-copy';
import { MODELS, MODELS_READ } from '@/lib/config/models';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EditorialHead, Numbered } from '../_components/editorial/Editorial';
import table from '../_components/editorial/table.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const copy = pagesCopy(await uiLocale()).models;
  return { title: copy.title, description: copy.dek };
}

/** The models that write here, as a table of facts with a page each, and how to use a stronger one. */
export default async function Models() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).models;
  const capacity = freeCapacity();
  const weights = (open: boolean | null) =>
    open === true ? copy.open : open === false ? copy.closed : copy.unknown;
  return (
    <main id="main-content" className="editorial bb-frame">
      <EditorialHead locale={locale} eyebrow={copy.eyebrow} title={copy.title} dek={copy.dek} />

      <Numbered n={1} id="free" title={copy.freeTitle}>
        <p>
          {copy.freeText}
          {capacity.links > 0 &&
            ` ${copy.freeNow(capacity.links - capacity.cooling.length, capacity.links)}`}
        </p>
        <div className={table.scroll}>
          <table className={table.table}>
            <thead>
              <tr>
                <th scope="col">{copy.model}</th>
                <th scope="col">{copy.developer}</th>
                <th scope="col">{copy.size}</th>
                <th scope="col">{copy.weights}</th>
                <th scope="col">{copy.licence}</th>
              </tr>
            </thead>
            <tbody>
              {MODELS.map((model) => (
                <tr key={model.slug}>
                  <th scope="row">
                    <Link href={`/models/${model.slug}`}>{model.name}</Link>
                  </th>
                  <td>{model.developer}</td>
                  <td className={table.num}>{model.size ?? '–'}</td>
                  <td>{weights(model.openWeights)}</td>
                  <td>{model.licence ?? copy.unknown}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>{copy.fallback(MODELS_READ)}</p>
      </Numbered>

      <Numbered n={2} id="stronger" title={copy.strongerTitle}>
        <p>{copy.strongerText}</p>
        <p>
          <Link className="bb-button bb-button--primary" href="/settings#own-model">
            {copy.strongerLink}
          </Link>
        </p>
        <p>{copy.noPlan}</p>
      </Numbered>
    </main>
  );
}
