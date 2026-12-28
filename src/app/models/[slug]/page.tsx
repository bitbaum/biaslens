import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { freeModelsHere } from '@/lib/ai/capacity';
import { MODELS, MODELS_READ, modelBySlug } from '@/lib/config/models';
import { pagesCopy } from '@/lib/config/pages-copy';
import { uiLocale } from '@/lib/i18n/ui-locale';

import styles from '../../who/who.module.css';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return MODELS.map((model) => ({ slug: model.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const model = modelBySlug((await params).slug);
  const copy = pagesCopy(await uiLocale()).models;
  if (!model) return { title: copy.model };
  return {
    title: copy.detail.metaTitle(model.name, model.developer),
    description: copy.detail.metaDescription(model.name),
  };
}

export default async function ModelPage({ params }: Props) {
  const model = modelBySlug((await params).slug);
  if (!model) notFound();
  const locale = await uiLocale();
  const copy = pagesCopy(locale).models.detail;
  // A model this server no longer asks keeps its page: the texts it wrote link here.
  const asked = freeModelsHere().models.includes(model);
  const rows: [string, string][] = [
    [copy.madeBy, model.developer],
    ...(model.size ? ([[copy.sizeLabel, model.size]] as [string, string][]) : []),
    [
      copy.weightsLabel,
      model.openWeights === true
        ? copy.weightsOpen
        : model.openWeights === false
          ? copy.weightsClosed
          : copy.weightsUnknown,
    ],
    ...(model.licence ? ([[copy.licenceLabel, model.licence]] as [string, string][]) : []),
    ...(model.published ? ([[copy.publishedLabel, model.published]] as [string, string][]) : []),
    [copy.hereLabel, asked ? copy.hereValue : copy.hereBefore],
  ];
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>
        <Link href="/models">{copy.kicker}</Link> · {copy.subtitle}
      </p>
      <h1>{model.name}</h1>
      <p className={styles.dek}>
        {asked ? copy.dek(model.developer) : copy.dekBefore(model.developer)}
      </p>
      <section className={styles.section}>
        <h2>{copy.onRecord}</h2>
        <ul className={styles.list}>
          {rows.map(([label, value]) => (
            <li key={label} className={styles.item}>
              <strong>{label}</strong>
              <p className={styles.meta}>{value}</p>
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          {copy.readFrom(model.read ?? MODELS_READ)}{' '}
          {model.sources.map((source, index) => (
            <span key={source.url}>
              {index > 0 ? ', ' : ''}
              <a href={source.url} target="_blank" rel="noopener noreferrer">
                {source.label}
              </a>
            </span>
          ))}
          .
        </p>
      </section>
      <section className={styles.section}>
        <h2>{copy.expectTitle}</h2>
        <p>{copy.expectText}</p>
        <p>
          <Link className="bb-button bb-button--secondary" href="/models#stronger">
            {copy.howStronger}
          </Link>
        </p>
      </section>
    </main>
  );
}
