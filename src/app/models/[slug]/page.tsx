import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { BRAND } from '@/lib/config/brand';
import { MODELS, MODELS_READ, modelBySlug } from '@/lib/config/models';

import styles from '../../who/who.module.css';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return MODELS.map((model) => ({ slug: model.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const model = modelBySlug((await params).slug);
  if (!model) return { title: 'Model not found' };
  return {
    title: `${model.name}, an AI model by ${model.developer}`,
    description: `Who made ${model.name}, whether its weights are open, and how ${BRAND.name} uses it.`,
  };
}

export default async function ModelPage({ params }: Props) {
  const model = modelBySlug((await params).slug);
  if (!model) notFound();
  const rows: [string, string][] = [
    ['Made by', model.developer],
    ...(model.size ? ([['Size', model.size]] as [string, string][]) : []),
    [
      'Weights',
      model.openWeights === true
        ? 'Published: anyone can download and run the model'
        : model.openWeights === false
          ? 'Not published'
          : 'No public record read',
    ],
    ...(model.licence ? ([['Licence', model.licence]] as [string, string][]) : []),
    ...(model.published
      ? ([['Weights first published', model.published]] as [string, string][])
      : []),
    ['Here', 'A free model, shared by every reader'],
  ];
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>
        <Link href="/models">AI models</Link> · AI model
      </p>
      <h1>{model.name}</h1>
      <p className={styles.dek}>
        An AI model by {model.developer}. On {BRAND.name} it is one of the free models that write
        simulations and readings.
      </p>
      <section className={styles.section}>
        <h2>On record</h2>
        <ul className={styles.list}>
          {rows.map(([label, value]) => (
            <li key={label} className={styles.item}>
              <strong>{label}</strong>
              <p className={styles.meta}>{value}</p>
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          Read {MODELS_READ} from:{' '}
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
        <h2>What to expect from it</h2>
        <p>
          A free model answers the points of an article, but rarely sounds like the person it
          simulates, and it knows less about them. Every position it puts in a person&apos;s mouth
          is marked on the text as from the article, from their record, or assumed.
        </p>
        <p>
          <Link className="bb-button bb-button--secondary" href="/models#stronger">
            How to use a stronger model
          </Link>
        </p>
      </section>
    </main>
  );
}
