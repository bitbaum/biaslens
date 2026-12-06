import type { Metadata } from 'next';
import Link from 'next/link';

import styles from '../_components/legal.module.css';
import { BRAND } from '@/lib/config/brand';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EnglishOnly } from '../_components/editorial/Editorial';

export const metadata: Metadata = {
  title: 'Terms',
  description: `The terms for using ${BRAND.name}: what it is, what it is not, and what you publish.`,
};

const CONTACT = 'cato@orangecat.ch';

export default async function TermsPage() {
  const locale = await uiLocale();
  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`} lang="en">
      <div lang={locale}>
        <EnglishOnly locale={locale} />
      </div>
      <p className={styles.kicker}>{BRAND.name}</p>
      <h1>Terms</h1>
      <p className={styles.meta}>Last changed 12 November 2026</p>
      <p>
        {BRAND.name} is beta research software made by bitbaum and run by Cato. Using it, or signing
        in, means accepting these terms.
      </p>

      <h2 id="what-is-and-is-not">What {BRAND.name} is, and is not</h2>
      <ul>
        <li>
          An examination of an article is unverified AI analysis. It shows who speaks, what is
          claimed and which passages an argument rests on; it is not a fact-check and not a verdict
          on an outlet or a person. Read the source before relying on it.
        </li>
        <li>
          It is a beta. Features change, and saved work may have to move when they do. Keep a copy
          of anything you cannot afford to lose.
        </li>
        <li>
          It is provided as it is, without warranty. The source code is open under the MIT licence:{' '}
          bitbaum/biaslens.
        </li>
      </ul>

      <h2 id="what-you-publish">What you publish</h2>
      <ul>
        <li>
          You are responsible for the articles and comments you publish. They are public under the
          name you chose, and anyone with the link can read and share them.
        </li>
        <li>
          Do not publish anything unlawful, anyone&apos;s private data, or text you have no right to
          share. Material like that is removed, and an account used for it can be closed.
        </li>
        <li>
          You keep the rights to what you write. You allow {BRAND.name} to show it, to examine it
          when you or a reader asks, and to show responses to it.
        </li>
      </ul>

      <h2 id="your-data">Your data</h2>
      <p>
        What {BRAND.name} keeps and how to have it removed is on the{' '}
        <Link href="/privacy">privacy page</Link>.
      </p>

      <h2 id="questions-and-reports">Questions and reports</h2>
      <p>
        To report something published here, or to ask about these terms, write to{' '}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.
      </p>

      <div className={styles.actions}>
        <a className="bb-button bb-button--secondary" href={`mailto:${CONTACT}`}>
          Report or ask
        </a>
        <Link className="bb-button bb-button--secondary" href="/privacy">
          Privacy
        </Link>
      </div>
    </main>
  );
}
