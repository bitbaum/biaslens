'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import type { CheckNote, ClaimAddress, ClaimMethod } from '@/lib/claims/rules';
import { claimCopy } from '@/lib/config/claim-copy';
import { ROUTES } from '@/lib/config/routes';

import styles from './claim.module.css';

export interface ClaimView {
  id: string;
  state: 'pending' | 'verified' | 'revoked';
  method: ClaimMethod;
  address: string | null;
  addressSource: string | null;
  code: string;
  checkNote: CheckNote | null;
  proofUrl: string | null;
}

/**
 * Claiming, one step on screen at a time: choose a listed address, get the
 * code, have it read back. The server decides every state; this only shows it.
 */
export function ClaimFlow({
  qid,
  name,
  addresses,
  initial,
}: {
  qid: string;
  name: string;
  /** Null: the public record could not be read for this page. */
  addresses: ClaimAddress[] | null;
  initial: ClaimView | null;
}) {
  const copy = claimCopy('en');
  const router = useRouter();
  const [claim, setClaim] = useState<ClaimView | null>(initial);
  const [choosing, setChoosing] = useState(false);
  const [chosen, setChosen] = useState<string | null>(
    initial?.address ?? addresses?.[0]?.address ?? null,
  );
  const [postLink, setPostLink] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const send = async (action: string, body: object) => {
    setBusy(action);
    setError(null);
    try {
      const response = await fetch('/api/profile/claim', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action, ...body }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        claim?: ClaimView | null;
        error?: { message?: string; reason?: string };
      };
      if (payload.ok) {
        setClaim(payload.claim ?? null);
        setChoosing(false);
        if (action === 'revoke' || payload.claim?.state === 'verified') router.refresh();
      } else if (payload.error?.reason === 'taken') {
        router.refresh();
      } else {
        setError(payload.error?.message ?? copy.failed);
      }
    } catch {
      setError(copy.failed);
    }
    setBusy(null);
  };

  const problem = error && (
    <p role="alert" className={styles.alert}>
      {error}
    </p>
  );

  if (claim?.state === 'verified') {
    return (
      <div className={styles.flow}>
        <p className={styles.verified}>{copy.verified(name)}</p>
        <p className={styles.hint}>{copy.verifiedNext}</p>
        <Link className="bb-button bb-button--primary" href={`${ROUTES.who}/${qid}/voice`}>
          {copy.toVoice}
        </Link>
        <button
          type="button"
          className={styles.quiet}
          disabled={!!busy}
          onClick={() => {
            if (window.confirm(copy.releaseConfirm)) void send('revoke', { id: claim.id });
          }}
        >
          {copy.release}
        </button>
        {problem}
      </div>
    );
  }

  // Choosing where the code goes: before a claim exists, or when moving one.
  if (!claim || choosing) {
    if (addresses === null) {
      return (
        <div className={styles.flow}>
          <p role="alert" className={styles.alert}>
            {copy.notes.record_unreachable}
          </p>
          <button
            type="button"
            className="bb-button bb-button--primary"
            onClick={() => router.refresh()}
          >
            {copy.check}
          </button>
        </div>
      );
    }
    if (!addresses.length) {
      return (
        <div className={styles.flow}>
          <p>{copy.noAddress(name)}</p>
          <a
            className={styles.source}
            href={`https://www.wikidata.org/wiki/${qid}`}
            target="_blank"
            rel="noreferrer"
          >
            Wikidata: {name} →
          </a>
          <button
            type="button"
            className="bb-button bb-button--primary"
            disabled={!!busy}
            onClick={() => void send('start', { qid })}
          >
            {copy.beginPending}
          </button>
          {problem}
        </div>
      );
    }
    return (
      <form
        className={styles.flow}
        onSubmit={(event) => {
          event.preventDefault();
          void send('start', { qid, address: chosen });
        }}
      >
        <p className={styles.hint}>{copy.how}</p>
        <fieldset className={styles.choices}>
          <legend>{copy.choose}</legend>
          {addresses.map((item) => (
            <label key={item.address} className={styles.choice}>
              <input
                type="radio"
                name="address"
                value={item.address}
                checked={chosen === item.address}
                onChange={() => setChosen(item.address)}
              />
              <span>
                {copy.methods[item.method](item.address)}
                <a href={item.source} target="_blank" rel="noreferrer">
                  {copy.listedBy}
                </a>
              </span>
            </label>
          ))}
        </fieldset>
        <button type="submit" className="bb-button bb-button--primary" disabled={!!busy || !chosen}>
          {copy.begin}
        </button>
        {problem}
      </form>
    );
  }

  const steps =
    claim.method === 'x' && claim.address
      ? copy.stepsX(claim.address)
      : claim.method === 'website' && claim.address
        ? copy.stepsWebsite(claim.address)
        : null;

  return (
    <form
      className={styles.flow}
      onSubmit={(event) => {
        event.preventDefault();
        void send('check', { id: claim.id, postLink: postLink || null });
      }}
    >
      <p className={styles.state}>{copy.pending}</p>
      {steps ? (
        <>
          <div className={styles.code}>
            <span className={styles.codeLabel}>{copy.codeLabel}</span>
            <code>{claim.code}</code>
            <button
              type="button"
              className="bb-button bb-button--secondary"
              onClick={() => {
                void navigator.clipboard?.writeText(claim.code).then(() => setCopied(true));
              }}
            >
              {copied ? copy.copied : copy.copyCode}
            </button>
          </div>
          <ol className={styles.steps}>
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          {claim.method === 'x' && (
            <label className={styles.field}>
              <span>{copy.postLink}</span>
              <input
                type="url"
                inputMode="url"
                autoComplete="off"
                placeholder={copy.postLinkHint}
                value={postLink}
                onChange={(event) => setPostLink(event.target.value)}
                required
              />
            </label>
          )}
        </>
      ) : (
        <p>{copy.pendingNoAddress}</p>
      )}
      <div aria-live="polite">
        {busy === 'check' ? (
          <p className={styles.hint}>{copy.checking}</p>
        ) : (
          claim.checkNote && (
            <p role="status" className={styles.alert}>
              {copy.notes[claim.checkNote]}
            </p>
          )
        )}
      </div>
      {problem}
      <button type="submit" className="bb-button bb-button--primary" disabled={!!busy}>
        {copy.check}
      </button>
      <div className={styles.quietRow}>
        {addresses !== null && (addresses.length > 1 || claim.method === 'none') && (
          <button
            type="button"
            className={styles.quiet}
            disabled={!!busy}
            onClick={() => setChoosing(true)}
          >
            {copy.otherAddress}
          </button>
        )}
        <button
          type="button"
          className={styles.quiet}
          disabled={!!busy}
          onClick={() => void send('revoke', { id: claim.id })}
        >
          {copy.withdraw}
        </button>
      </div>
    </form>
  );
}
