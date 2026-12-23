'use client';

import { useEffect, useState } from 'react';

import { rememberLastReading } from '@/lib/client/last-reading';
import type { OutputLanguage } from '@/lib/config/languages';
import { replyCopy } from '@/lib/config/reply-copy';

import { MORE_NETWORKS, QUICK_NETWORKS } from './networks';
import styles from './share.module.css';

/**
 * Share, in one tap. On a phone the system sheet opens with the text, the
 * link and, where the device takes files, the card image; elsewhere the link
 * is copied. WhatsApp, Telegram and X sit in the open; the other networks
 * stay one step back.
 * `path` is the page being shared; the origin is read in the browser so the
 * link is right on any host.
 */
export function ShareBar({
  path,
  text,
  title,
  imagePath,
  language,
  shareTone = 'primary',
}: {
  path: string;
  /** What goes with the link. The link is appended here, not by the caller. */
  text: string;
  title: string;
  imagePath?: string;
  language: OutputLanguage;
  /** Use secondary when another control on the page is already the primary action. */
  shareTone?: 'primary' | 'secondary';
}) {
  const copy = replyCopy(language);
  const [copied, setCopied] = useState(false);
  const url = () => window.location.origin + path;
  const message = () => `${text} ${url()}`;

  useEffect(() => {
    const match = path.match(/^\/r\/([A-Za-z0-9_-]{8,40})$/);
    if (match) rememberLastReading(match[1]!, title);
  }, [path, title]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const share = async () => {
    if (!navigator.share) return copyLink();
    const data: ShareData = { title, text, url: url() };
    if (imagePath) {
      try {
        const blob = await (await fetch(imagePath)).blob();
        const file = new File([blob], 'biaslens.png', { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) data.files = [file];
      } catch {
        // The text and link still go out without the image.
      }
    }
    try {
      await navigator.share(data);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copyLink();
    }
  };

  const shareClass =
    shareTone === 'primary' ? 'bb-button bb-button--primary' : 'bb-button bb-button--secondary';

  return (
    <div className={styles.bar}>
      <div className={styles.actions}>
        <button type="button" className={shareClass} onClick={share}>
          {copy.share}
        </button>
        <button type="button" className="bb-button bb-button--secondary" onClick={copyLink}>
          {copied ? copy.copied : copy.copyLink}
        </button>
      </div>
      <div className={styles.networks}>
        {QUICK_NETWORKS.map((network) => (
          <a
            key={network.name}
            href="#"
            onClick={(event) => {
              event.preventDefault();
              window.open(network.href(message(), url(), title), '_blank', 'noopener');
            }}
          >
            {network.translated ? copy[network.translated] : network.name}
          </a>
        ))}
      </div>
      <details className={styles.more}>
        <summary>{copy.sendVia}</summary>
        <div className={styles.networks}>
          {MORE_NETWORKS.map((network) => (
            <a
              key={network.name}
              href="#"
              onClick={(event) => {
                event.preventDefault();
                window.open(network.href(message(), url(), title), '_blank', 'noopener');
              }}
            >
              {network.translated ? copy[network.translated] : network.name}
            </a>
          ))}
        </div>
      </details>
      <span role="status" className={styles.status}>
        {copied ? copy.copied : ''}
      </span>
    </div>
  );
}
