'use client';

import { useState } from 'react';

/**
 * A picture served by Wikimedia Commons. Nothing is stored here; if the file
 * is gone or Commons cannot be reached, the picture is left out rather than
 * shown broken.
 */
export function CommonsImage({
  src,
  alt,
  width,
  height,
  className,
  eager = false,
  credit,
}: {
  src: string;
  alt: string;
  width: number;
  height?: number;
  className?: string;
  eager?: boolean;
  /** With the file's page on Commons: shown as a figure with its credit, which names author and licence. */
  credit?: { page: string; className?: string };
}) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const image = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
  if (!credit) return image;
  return (
    <figure className={credit.className}>
      {image}
      <figcaption>
        <a href={credit.page} target="_blank" rel="noopener noreferrer">
          Picture: Wikimedia Commons
        </a>{' '}
        (author and licence there)
      </figcaption>
    </figure>
  );
}
