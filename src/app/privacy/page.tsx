import type { Metadata } from 'next';
import Link from 'next/link';

import styles from '../_components/legal.module.css';
import { BRAND } from '@/lib/config/brand';
import { uiLocale } from '@/lib/i18n/ui-locale';

import { EnglishOnly } from '../_components/editorial/Editorial';

export const metadata: Metadata = {
  title: 'Privacy',
  description: `What ${BRAND.name} keeps, where it goes, and how to have it removed.`,
};

const CONTACT = BRAND.contact;

/**
 * Every line here was checked against the code that does it (schema,
 * accountkit, ai-kit, the routes that call out). Change the page with the
 * behaviour, in the same pull request.
 */
export default async function PrivacyPage() {
  const locale = await uiLocale();
  return (
    <main id="main-content" className={`editorial bb-frame ${styles.page}`} lang="en">
      <div lang={locale}>
        <EnglishOnly locale={locale} />
      </div>
      <p className={styles.kicker}>{BRAND.name}</p>
      <h1>Privacy</h1>
      <p className={styles.meta}>Last changed 6 December 2026</p>
      <p>
        {BRAND.name} is beta research software made by bitbaum and run by Cato. It keeps what it
        needs to sign you in, to hold what you write and save, and to answer what you ask of it. It
        has no advertising, sells no data and runs no analytics or tracking scripts.
      </p>

      <h2 id="your-account">Your account</h2>
      <ul>
        <li>
          Your email address and a password (stored only as a hash), or the sign-in methods you
          added instead: a passkey, a Lightning wallet&apos;s public key, OrangeCat, or the shared
          bitbaum sign-in (Google or GitHub). From those providers {BRAND.name} keeps the account
          identifier and the name they send.
        </li>
        <li>The name you choose as your byline, and whether two-factor sign-in is on.</li>
        <li>
          Sign-in cookies that keep you signed in, and <code>bl_lang</code>, which remembers the
          language you picked with the EN / DE / FR switch, for a year; it is set only when you pick
          one. {BRAND.name} sets no other cookies.
        </li>
        <li>
          Sign-in links and password resets are sent by email through Resend, which sees the address
          and the message.
        </li>
        <li>
          {BRAND.name} counts how often things are done here (an article examined, a simulation
          written): one number per day and kind of action, shown on the Numbers page. The count
          holds nothing about you, your device or the article. There is no analytics service and no
          tracking cookie.
        </li>
      </ul>

      <h2 id="what-you-write-and-save">What you write and save</h2>
      <ul>
        <li>
          Articles and drafts you save, and comments you post. A published article or comment is
          public; a draft is visible only to you.
        </li>
        <li>
          A reading you save or share (<code>/r/…</code>): the report, with the passages it quotes,
          and the article&apos;s link and title, not its full text. Replies you send, rewrites you
          make (the rewritten text, not the original) and investigations you save (the question, its
          sources and your drafts) are kept at their own address.
        </li>
      </ul>

      <h2 id="what-leaves-to-answer-you">What leaves {BRAND.name} to answer you</h2>
      <ul>
        <li>
          Text you examine, rewrite or ask writing help about, and recordings you dictate, are sent
          to the AI model providers {BRAND.name} is configured with (currently Groq and OpenRouter)
          to produce the answer. {BRAND.name} keeps neither the recording nor the full article text
          afterwards.
        </li>
        <li>
          If you copy a prompt to use in another AI app, the article text in it goes to that app
          when you paste it there, under that app’s terms; {BRAND.name} sends nothing to it. A text
          you paste back is checked by {BRAND.name}’s AI providers like any other and published
          under the simulation label.
        </li>
        <li>
          If you add your own AI key in Settings, it is kept in your browser only. It travels with
          each simulation request to {BRAND.name}, which passes it to the vendor you chose and
          neither stores nor logs it; the article text of that request then goes to that vendor, on
          your account.
        </li>
        <li>
          A link you give is fetched by the {BRAND.name} server from its publisher. Photo searches
          go to Wikimedia Commons, people and outlets are looked up on Wikidata and Wikipedia, their
          works on Wikidata, Open Library, the Internet Archive and their own YouTube channel, and
          studies on Crossref.
        </li>
        <li>
          If you are signed in when you ask for a simulation or bring one, your display name is
          shown on it and on that person’s profile. Not signed in, it is shown as made by a reader
          who was not signed in.
        </li>
        <li>
          The author and outlet of an article you examine, and a public figure you ask {BRAND.name}{' '}
          to simulate, get a public profile page. A simulation you ask for is listed there under its
          label; a reading made from text you pasted is not.
        </li>
        <li>
          If you claim a profile, {BRAND.name} stores the claim with your account: the profile, the
          address you chose from its public record, your code, when it was checked and where the
          code was read. A verified profile shows that address, the date and the place the code was
          read to everyone; it does not show your account. A claim you withdraw or a profile you
          give up is kept as revoked.
        </li>
        <li>
          If you hold a profile, what you approve, change or answer there is stored with your
          account and the claim you hold. What you say to change a simulation is kept as a position
          you stated and given to later simulations of you; you can take each one back on My voice.
          What a reader changes in a simulation is kept too, marked as a reader&apos;s change, and
          never given to a model.
        </li>
        <li>
          When you examine an article or ask for a simulation or a rewrite, the request is kept as a
          job while it is done: what was asked, the result, and who asked, which is your account
          when you are signed in. When you are not, it is a fingerprint made from your network
          address and the date, which changes every day, so it cannot connect your visits from one
          day to the next. It is used only to count the day&apos;s allowance. The text of an article
          you examine is removed from the job as soon as the reading is done.
        </li>
        <li>
          When you suggest a profile, the name, your one line about the person, the links you gave
          and what the server read from them are stored with your account. A suggestion is not
          published; it is reviewed first.
        </li>
        <li>
          When you follow a profile, that you follow it is stored with your account, so your desk
          can show what comes in about it. Nobody else sees whom you follow, and no count of
          followers is shown.
        </li>
      </ul>

      <h2 id="kept-only-in-your-browser">Kept only in your browser</h2>
      <p>
        Unsaved drafts, the research notebook, the investigations and follows on My desk, the visit
        streak and your settings are stored in this browser and are never sent to {BRAND.name}{' '}
        unless you save them. Clearing the browser&apos;s site data removes them.
      </p>

      <h2 id="removing-it">Removing it</h2>
      <p>
        Under <Link href="/account">Profile &amp; security</Link> you can delete your account and
        your sign-in methods. Deleting it also deletes what you wrote here: your articles (with the
        comments under them), your comments, texts you brought, your claim to a profile with the
        answers you published under it, the positions you added to any profile, the profiles you
        suggested and follow, and your queued work. Approvals you gave come off the simulations.
        Simulations you asked for stay, no longer linked to you.{' '}
        <a href={`mailto:${CONTACT}`}>{CONTACT}</a> answers any question about your data, and
        requests for a copy of it.
      </p>

      <div className={styles.actions}>
        <Link className="bb-button bb-button--secondary" href="/account">
          Profile &amp; security
        </Link>
        <a className="bb-button bb-button--secondary" href={`mailto:${CONTACT}`}>
          Write to {CONTACT}
        </a>
        <Link className="bb-button bb-button--secondary" href="/terms">
          Terms
        </Link>
      </div>
    </main>
  );
}
