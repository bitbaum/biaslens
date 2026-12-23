import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sql } from 'drizzle-orm';
import {
  backOfficeLang,
  defineBackOffice,
  prepared,
  screenOf,
  type Provider,
} from '@bitbaum/adminkit';
import { numbersScreen, usageReport } from '@bitbaum/adminkit/numbers';
import { Numbers } from '@bitbaum/adminkit/numbers/react';
import { backOfficePage } from '@bitbaum/adminkit/react';
import '@bitbaum/chartkit/styles.css';

import { authSite, mailConfigured } from '@/lib/auth';
import { BRAND } from '@/lib/config/brand';
import { ROUTES } from '@/lib/config/routes';
import { db } from '@/lib/db/client';
import { assessBetaReadiness } from '@/lib/health/readiness';
import { uiLocale } from '@/lib/i18n/ui-locale';
import { access, caller, run, signedIn } from '@/lib/manage/access';
import { newAccounts, readingsPerWeek, suggestions, workLastDay } from '@/lib/manage/data';
import { usageFacts } from '@/lib/manage/usage';
import { usageSummary } from '@/lib/usage/store';
import { decide, invite, remove, revoke } from '../actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Manage', robots: { index: false, follow: false } };

const office = defineBackOffice({
  product: BRAND.name,
  screens: [numbersScreen(BRAND.name)],
});
const BASE = '/manage';

/** The back office: adminkit's five screens over BiasLens's own data. */
export default async function Manage({
  params,
  searchParams,
}: {
  params: Promise<{ screen?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  // The owner's first visit makes them the admin, once.
  await access.claimFirstAdmin(await signedIn()).catch(() => false);
  const [{ screen }, query, locale] = await Promise.all([params, searchParams, uiLocale()]);
  const lang = backOfficeLang(locale);
  const say = (en: string, de: string) => (lang === 'de' ? de : en);
  const ready = () => assessBetaReadiness(process.env);

  const waiting: Provider = async () =>
    (await suggestions(db))
      .filter((row) => row.state === 'received')
      .map((row) => ({
        id: `suggestion:${row.id}`,
        area: 'customers',
        urgency: 'soon',
        title: say(
          `A reader suggested a profile: ${row.name}.`,
          `Jemand hat ein Profil vorgeschlagen: ${row.name}.`,
        ),
        detail: row.about,
        act: {
          label: say('Look at the sources', 'Quellen ansehen'),
          href: `inbox#r-${row.id}`,
        },
        since: row.createdAt.toISOString(),
      }));
  const health: Provider = async () =>
    ready().checks.ai === 'credentials-present'
      ? []
      : [
          {
            id: 'health:ai',
            area: 'health',
            urgency: 'now',
            title: say('No article can be examined.', 'Kein Artikel kann geprüft werden.'),
            act: { label: say('See what is missing', 'Sehen, was fehlt'), href: 'health' },
          },
        ];

  const page = await backOfficePage({
    office,
    screen: screenOf(screen),
    who: await caller(),
    base: BASE,
    lang,
    Link,
    labels: {
      inbox: {
        markDone: say('Decline', 'Ablehnen'),
        reopen: say('Look at it again', 'Nochmals ansehen'),
        done: say('Declined', 'Abgelehnt'),
      },
    },
    leads: {
      inbox: say(
        'Profiles readers asked for, and why.',
        'Profile, die sich Lesende gewünscht haben, und warum.',
      ),
      money: say(
        'How much it is used. Nothing is sold yet.',
        'Wie viel es genutzt wird. Noch wird nichts verkauft.',
      ),
    },
    overview: async () => {
      const [actions, usage, accounts] = await Promise.all([
        prepared([health, waiting]),
        usageSummary(db, 14),
        newAccounts(db),
      ]);
      const readings = readingsPerWeek(usage.days);
      return {
        actions,
        all: query.all === '1',
        welcome: query.welcome === '1',
        trends: [
          {
            label: say('Articles examined', 'Geprüfte Artikel'),
            now: readings.current,
            before: readings.previous,
          },
          {
            label: say('New accounts', 'Neue Konten'),
            now: accounts.now,
            before: accounts.before,
          },
        ],
      };
    },
    inbox: async () => ({
      items: (await suggestions(db)).map((row) => ({
        id: row.id,
        receivedAt: row.createdAt.toISOString(),
        from: row.name,
        kind: say('Suggested profile', 'Vorgeschlagenes Profil'),
        message: [
          row.about,
          ...row.sources.map(
            (source) =>
              `${source.namesPerson ? '✓' : '✗'} ${source.title ?? source.url}\n${source.url}`,
          ),
        ].join('\n\n'),
        done: row.state === 'declined',
        act: { label: say('Search the public record', 'Im Register suchen'), href: ROUTES.who },
      })),
      setDone: decide,
      emptyAction: {
        label: say('See where readers suggest one', 'Sehen, wo man eines vorschlägt'),
        href: ROUTES.who,
      },
    }),
    people: async () => {
      const [managers, pending, events] = await Promise.all([
        access.managers(),
        access.pendingInvites(),
        access.recentEvents(15),
      ]);
      const fresh = typeof query.invite === 'string' ? query.invite : null;
      return {
        managers,
        pending,
        events,
        invite,
        revoke,
        remove,
        ...(fresh ? { fresh: `${authSite.url}${BASE}/join?t=${encodeURIComponent(fresh)}` } : {}),
      };
    },
    health: async () => {
      const [data, work] = await Promise.all([
        db.execute(sql`select 1`).then(
          () => true,
          () => false,
        ),
        workLastDay(db).catch(() => null),
      ]);
      const ai = ready().checks.ai === 'credentials-present';
      return {
        checks: [
          { id: 'site', ok: true },
          { id: 'data', ok: data },
          { id: 'mail', ok: mailConfigured() },
          {
            id: 'readings',
            name: say('Examining articles', 'Artikel prüfen'),
            // More failed than finished is a problem; a single miss is not.
            ok: ai && (!work || work.failed <= work.done),
            status: !ai
              ? say('No AI provider is set up.', 'Kein KI-Anbieter ist eingerichtet.')
              : work
                ? say(
                    `${work.done} finished and ${work.failed} failed in the last day`,
                    `${work.done} fertig und ${work.failed} misslungen seit gestern`,
                  )
                : say('Could not be read just now.', 'Gerade nicht lesbar.'),
          },
        ],
        support: {
          version: process.env.BUILD_COMMIT || undefined,
          errors: [],
          links: [{ label: say('The health check', 'Die Zustandsprüfung'), href: '/api/health' }],
        },
      };
    },
    money: async () => ({
      figures: [
        { label: say('Accounts', 'Konten'), value: (await newAccounts(db)).all },
        {
          label: say('Articles examined in 30 days', 'Geprüfte Artikel in 30 Tagen'),
          value: (await usageSummary(db)).totals.reading,
        },
      ],
      links: [
        {
          title: say('Use, day by day', 'Nutzung pro Tag'),
          body: say(
            `Nothing is sold on ${BRAND.name} yet, so these are the figures there are.`,
            `Auf ${BRAND.name} wird noch nichts verkauft; das sind die Zahlen, die es gibt.`,
          ),
          href: '/numbers',
        },
      ],
    }),
    own: {
      numbers: async () => {
        const facts = await usageFacts(db, run).catch(() => null);
        return (
          <Numbers
            report={facts && usageReport(facts, new Date())}
            base={BASE}
            lang={lang}
            Link={Link}
          />
        );
      },
    },
  });
  if (!page) notFound();
  return (
    <main id="main-content" className="bb-frame">
      {page}
    </main>
  );
}
