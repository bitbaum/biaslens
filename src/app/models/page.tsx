import type { Metadata } from 'next';
import Link from 'next/link';

import { freeCapacity } from '@/lib/ai/capacity';
import { BRAND } from '@/lib/config/brand';
import { MODELS, MODELS_READ } from '@/lib/config/models';

import styles from '../who/who.module.css';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: `The AI models that write on ${BRAND.name}`,
  description:
    'Which AI model wrote a text, who made the model, whether its weights are open, and how to use a stronger one.',
};

export default function Models() {
  const capacity = freeCapacity();
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>Open</p>
      <h1>The AI models that write here</h1>
      <p className={styles.dek}>
        Every simulation and reading says which model wrote it. These are the models, who made them,
        and where each fact about them was read.
      </p>
      <section className={styles.section}>
        <h2>Free models</h2>
        <p className={styles.note}>
          Without a model of your own, a text is written by one of these, whichever has capacity.
          They cost nothing and are shared by every reader. They are not the strongest models: they
          answer the points of an article, but a stronger model sounds far more like the person.
          {capacity.links > 0 &&
            ` Right now ${capacity.links - capacity.cooling.length} of ${capacity.links} free models are available on this server.`}
        </p>
        <ul className={styles.list}>
          {MODELS.map((model) => (
            <li key={model.slug} className={styles.item}>
              <strong>
                <Link href={`/models/${model.slug}`}>{model.name}</Link>
              </strong>
              <p className={styles.meta}>
                {model.developer}
                {model.size ? ` · ${model.size}` : ''}
                {model.openWeights === true
                  ? ' · open weights'
                  : model.openWeights === false
                    ? ' · weights not published'
                    : ''}
                {model.licence ? ` · ${model.licence}` : ''}
              </p>
            </li>
          ))}
        </ul>
        <p className={styles.note}>
          When all of these are busy, a free router picks any other free model; the text then names
          that model, and it may have no page here yet. Facts read {MODELS_READ}.
        </p>
      </section>
      <section className={styles.section} id="stronger">
        <h2>A stronger model</h2>
        <p>
          You can have your texts written by a stronger model today by adding your own model key. It
          is used for your requests only, and the text says which model wrote it.
        </p>
        <p>
          <Link className="bb-button bb-button--primary" href="/settings#own-model">
            Use your own model
          </Link>
        </p>
        <p className={styles.note}>
          A paid plan with a stronger model included is not offered yet.
        </p>
      </section>
    </main>
  );
}
