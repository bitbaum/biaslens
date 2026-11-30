'use client';

import { BYOK_VENDORS, byokKeyHint, byokLabel, byokVendor } from '@bitbaum/ai-kit/byok';
import { useEffect, useState } from 'react';

import { readOwnModel, saveOwnModel, type OwnModel } from '@/lib/client/local';

import styles from './settings.module.css';
import { BRAND } from '@/lib/config/brand';

type Probe = { ok: boolean; message: string; models: string[]; suggested: string | null };

/**
 * A reader's own AI model for simulated voices. The key stays in this browser
 * and travels with each request to BiasLens, which passes it to the vendor
 * and keeps nothing. Three steps, one at a time: vendor, key (checked with
 * the vendor), model.
 */
export function OwnModelSettings() {
  const [saved, setSaved] = useState<OwnModel | null>(null);
  const [vendor, setVendor] = useState('anthropic');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [probe, setProbe] = useState<Probe | null>(null);
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => {
    queueMicrotask(() => setSaved(readOwnModel()));
  }, []);
  const info = byokVendor(vendor);

  const check = async () => {
    setChecking(true);
    setProbe(null);
    setStatus('');
    try {
      const response = await fetch('/api/ai/own-model', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ vendor, apiKey: apiKey.trim() }),
      });
      const payload = (await response.json()) as {
        ok?: boolean;
        probe?: Probe;
        error?: { message?: string };
      };
      if (!payload.ok || !payload.probe) {
        setStatus(payload.error?.message ?? 'The key could not be checked right now.');
      } else {
        setProbe(payload.probe);
        if (payload.probe.ok) setModel(payload.probe.suggested ?? payload.probe.models[0] ?? '');
      }
    } catch {
      setStatus('The key could not be checked right now.');
    }
    setChecking(false);
  };

  if (saved) {
    return (
      <section className={styles.group} aria-labelledby="own-model-heading">
        <h2 id="own-model-heading">Your own AI model</h2>
        <p>
          Simulated voices are written by <strong>{byokLabel(saved as never)}</strong>, on your key
          ending {byokKeyHint(saved.apiKey)}.
        </p>
        <p className={styles.meta}>
          The key is kept in this browser only. {BRAND.name} passes it to the vendor with each
          request and stores nothing; the vendor bills your account.
        </p>
        <button
          type="button"
          className="bb-button bb-button--secondary"
          onClick={() => {
            saveOwnModel(null);
            setSaved(null);
            setApiKey('');
            setProbe(null);
            setStatus('Removed from this device. Simulations use the free models again.');
          }}
        >
          Remove key from this device
        </button>
        <p role="status" className={styles.meta}>
          {status}
        </p>
      </section>
    );
  }

  return (
    <section className={styles.group} aria-labelledby="own-model-heading">
      <h2 id="own-model-heading">Your own AI model</h2>
      <p>
        A simulated voice is only as good as the model that writes it. {BRAND.name} uses free models
        by default; with your own key, simulations are written by the model you choose.
      </p>
      <label className={styles.stack}>
        <span>Vendor</span>
        <select
          className="bb-control"
          value={vendor}
          onChange={(event) => {
            setVendor(event.target.value);
            setProbe(null);
            setModel('');
          }}
        >
          {BYOK_VENDORS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.stack}>
        <span>API key</span>
        <input
          className="bb-control"
          type="password"
          autoComplete="off"
          spellCheck={false}
          value={apiKey}
          placeholder={info?.keyHint}
          onChange={(event) => {
            setApiKey(event.target.value);
            setProbe(null);
          }}
        />
      </label>
      {info && (
        <p className={styles.meta}>
          <a href={info.keyUrl} target="_blank" rel="noreferrer">
            Get a key from {info.label}
          </a>
          . It is kept in this browser only and sent to {info.label} through {BRAND.name}, which
          stores nothing.
        </p>
      )}
      {!probe?.ok && (
        <button
          type="button"
          className="bb-button bb-button--secondary"
          disabled={checking || apiKey.trim().length < 8}
          onClick={() => void check()}
        >
          {checking ? 'Checking with the vendor…' : 'Check key'}
        </button>
      )}
      {probe && !probe.ok && <p role="alert">{probe.message}</p>}
      {probe?.ok && (
        <>
          <p className={styles.meta}>{probe.message}</p>
          <label className={styles.stack}>
            <span>Model</span>
            {probe.models.length ? (
              <select
                className="bb-control"
                value={model}
                onChange={(event) => setModel(event.target.value)}
              >
                {probe.models.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="bb-control"
                value={model}
                placeholder={info?.modelExample}
                spellCheck={false}
                onChange={(event) => setModel(event.target.value)}
              />
            )}
          </label>
          <button
            type="button"
            className="bb-button bb-button--primary"
            disabled={model.trim().length < 2}
            onClick={() => {
              const next = { vendor, apiKey: apiKey.trim(), model: model.trim() };
              saveOwnModel(next);
              setSaved(next);
              setStatus('Saved on this device.');
            }}
          >
            Use this model for simulations
          </button>
        </>
      )}
      <p role="status" className={styles.meta}>
        {status}
      </p>
    </section>
  );
}
