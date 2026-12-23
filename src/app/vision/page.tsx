import type { Metadata } from 'next';
import Link from 'next/link';

import { BRAND } from '@/lib/config/brand';
import { pagesCopy } from '@/lib/config/pages-copy';
import { ROUTES } from '@/lib/config/routes';
import { loadFleetIdentity } from '@/lib/fleet/identity';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EditorialHead, NextStep, Numbered } from '../_components/editorial/Editorial';
import styles from '../_components/editorial/record.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const copy = pagesCopy(await uiLocale()).vision;
  return { title: copy.title, description: copy.dek };
}

/**
 * Vision, mission, problem and solution from the Loki project profile.
 * Fallback sentences come from the product description already in this repo.
 */
export default async function VisionPage() {
  const locale = await uiLocale();
  const copy = pagesCopy(locale).vision;
  const identity = await loadFleetIdentity();
  const vision = identity?.vision ?? BRAND.description;
  const mission = identity?.mission ?? copy.fallbackMission;
  const problem = identity?.problem ?? copy.fallbackProblem;
  const solution = identity?.solution ?? copy.fallbackSolution;
  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`}>
      <EditorialHead locale={locale} eyebrow={copy.eyebrow} title={copy.title} dek={vision} />

      <Numbered n={1} id="mission" title={copy.missionTitle}>
        <p>{mission}</p>
      </Numbered>

      <Numbered n={2} id="problem" title={copy.problemTitle}>
        <p>{problem}</p>
      </Numbered>

      <Numbered n={3} id="solution" title={copy.solutionTitle}>
        <p>{solution}</p>
      </Numbered>

      <Numbered n={4} id="open" title={copy.openTitle}>
        <p>{copy.openText}</p>
        <ul className={styles.inline}>
          <li>
            <Link href={ROUTES.open}>{copy.openLink}</Link>
          </li>
          <li>
            <Link href={ROUTES.roadmap}>{copy.roadmapLink}</Link>
          </li>
          <li>
            <Link href={ROUTES.changelog}>{copy.changelogLink}</Link>
          </li>
        </ul>
      </Numbered>

      <NextStep href={ROUTES.analyze} label={copy.next} />
    </main>
  );
}
