import type { Metadata } from 'next';
import Link from 'next/link';

import styles from '../who/who.module.css';
import { BRAND } from '@/lib/config/brand';

export const metadata: Metadata = {
  title: `What ${BRAND.name} is`,
  description: `${BRAND.name} shows how an article argues, lets the people it names answer as labelled AI simulations, and keeps everyone’s real work and AI text apart.`,
};

const CONTACT = BRAND.contact;

export default function About() {
  return (
    <main id="main-content" className={`bb-frame ${styles.page}`}>
      <p className={styles.kicker}>About</p>
      <h1>What {BRAND.name} is</h1>
      <p className={styles.dek}>
        A tool for reading the news on purpose. Give it an article; it shows how the article argues,
        and lets the argument continue.
      </p>

      <section className={styles.section}>
        <h2>What you can do</h2>
        <ul className={styles.list}>
          <li className={styles.item}>
            <strong>Examine an article.</strong>
            <p className={styles.meta}>
              Who speaks and who does not, which claims rest on what, which figures have no source,
              and the passages that shape your conclusion, each one marked in the text.
            </p>
          </li>
          <li className={styles.item}>
            <strong>Hear the other side.</strong>
            <p className={styles.meta}>
              Ask how a person the article names would answer it. The answer is a simulation written
              by AI, labelled as one above and below the text, and every position in it says whether
              it comes from the article, from their record, or was assumed, and why.
            </p>
          </li>
          <li className={styles.item}>
            <strong>See who is speaking.</strong>
            <p className={styles.meta}>
              Authors, outlets and simulated voices have a profile: their public record and their
              own work, each line with its source, and AI text in their voice kept apart from it.
            </p>
          </li>
          <li className={styles.item}>
            <strong>Answer.</strong>
            <p className={styles.meta}>
              Send a reply worth reading to whoever shared the article, or write your own piece and
              have it examined the same way.
            </p>
          </li>
        </ul>
        <Link className="bb-button bb-button--secondary" href="/">
          Examine an article
        </Link>
      </section>

      <section className={styles.section}>
        <h2>What it is not</h2>
        <p className={styles.note}>
          Not a fact-check and not a bias score. A report is an AI reading of one text, checked by
          code against that text and by nobody against the world; it says so on every page.{' '}
          {BRAND.name}
          never puts a political label on an article or a person in its own voice. The method is
          public and can be challenged.
        </p>
        <Link href="/methodology">How the method works →</Link>
      </section>

      <section className={styles.section}>
        <h2>What it costs</h2>
        <p className={styles.note}>
          Reading and examining are free, within an hourly limit, and need no account. Simulated
          voices are written by free AI models; with your own AI key they are written by the model
          you choose, at your vendor’s price.
        </p>
        <Link href="/settings#own-model">Use your own model →</Link>
      </section>

      <section className={styles.section}>
        <h2>For newsrooms, schools and teams</h2>
        <p className={styles.note}>
          If you would use {BRAND.name} with a class, an editorial team or a communications desk,
          say what you need: it decides what is built next.
        </p>
        <a
          className="bb-button bb-button--secondary"
          href={`mailto:${CONTACT}?subject=${encodeURIComponent(`${BRAND.name} for a team`)}`}
        >
          Write to {CONTACT}
        </a>
      </section>

      <section className={styles.section}>
        <h2>Open</h2>
        <p className={styles.note}>
          The code, the method, the roadmap and the usage numbers are public.
        </p>
        <ul className={styles.channels}>
          <li>
            <a href="https://github.com/bitbaum/biaslens">Source code</a>
          </li>
          <li>
            <Link href="/numbers">Numbers</Link>
          </li>
          <li>
            <Link href="/roadmap">Roadmap</Link>
          </li>
          <li>
            <Link href="/changelog">Changelog</Link>
          </li>
          <li>
            <Link href="/privacy">Privacy</Link>
          </li>
        </ul>
      </section>
    </main>
  );
}
